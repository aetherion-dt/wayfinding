import json, random, statistics, sys
from pathlib import Path
from ortools.sat.python import cp_model

K = 5


def garage(seed):
    r = random.Random(seed)
    while True:
        g = [[] for _ in range(30)]
        for i in range(30):
            for j in (i + 1, i + 6):
                if j < 30 and (j - i == 6 or j % 6) and r.random() < 0.78:
                    g[i].append(j)
                    g[j].append(i)
        if len(distances(g)) == 30:
            break
    d = distances(g)
    arrows = [min(a, key=d.get) for a in g]
    pillars = [i for i in range(30) if r.random() < 0.3]
    view = [
        [i] + [j for j in a if j != 5 and arrows[j] == i and j not in pillars]
        for i, a in enumerate(g)
    ]
    return dict(graph=g, view=view, pillars=pillars)


def distances(g):
    q = [5]
    d = {5: 0}
    for i in q:
        for j in g[i]:
            if j not in d:
                d[j] = d[i] + 1
                q.append(j)
    return d


def choice_stream(seed):
    # CPython choice consumes the high bit_length(n) bits per attempt.
    # For 1–4 neighbors, every draw below 4 guarantees acceptance.
    rng = random.Random(seed)
    draws = []
    accepted = 0
    while accepted < 24:
        value = rng.getrandbits(3)
        draws.append(str(value))
        accepted += value < 4
    return "".join(draws)


def solve(site, seed):
    g, v = site["graph"], site["view"]
    d = distances(g)
    arrow = [min(a, key=d.get) for a in g]
    candidates = [i for i in range(30) if i != 5]
    model = cp_model.CpModel()
    x = {i: model.NewBoolVar(str(i)) for i in candidates}
    model.Add(sum(x.values()) == K)
    terms = []
    for j in candidates:
        y = model.NewBoolVar("covered" + str(j))
        model.Add(y <= sum(x[i] for i in candidates if j in v[i]))
        # Reward guidance where an unguided step can increase distance.
        terms.append(y * (len(g[j]) - 1) * (3 if j == 24 else 1))
    model.Maximize(sum(terms))
    solver = cp_model.CpSolver()
    solver.parameters.num_search_workers = 1
    if solver.Solve(model) != cp_model.OPTIMAL:
        raise RuntimeError("No optimal solution")
    layouts = [
        [0, 4, 14, 24, 28],
        sorted(candidates, key=lambda i: -len(g[i]))[:K],
        [i for i in candidates if solver.Value(x[i])],
    ]

    def walk(signs, t, mode):
        r = random.Random(seed * 1000 + t)
        path = [24]
        wrong = 0
        seen = set(
            j for k, i in enumerate(signs) if mode != 1 or k != t % K for j in v[i]
        )
        for _ in range(24):
            i = path[-1]
            if i == 5:
                break
            a = [j for j in g[i] if j not in path[-2:]] or g[i]
            if mode == 2:
                a = [j for j in a if path.count(j) == min(map(path.count, a))]
            j = arrow[i] if i in seen else r.choice(a)
            wrong += d[j] > d[i]
            path.append(j)
        return [path, wrong, (len(path) - 1 - d[24]) * 8 if path[-1] == 5 else None]

    rows = []
    for mode in range(3):
        for s in layouts:
            runs = [walk(s, t, mode) for t in range(100)]
            ok = [z for _, _, z in runs if z != None]
            rows.append(
                dict(
                    miss=100 - len(ok),
                    wrong=sum(w for _, w, _ in runs) / 100,
                    extra=sum(ok) / len(ok) if ok else None,
                    runs=runs,
                )
            )
    controls = []
    if seed >= 20:
        rng = random.Random(100000 + seed)
        for _ in range(20):
            signs = rng.sample(candidates, K)
            misses = sum(walk(signs, t, 0)[2] is None for t in range(100))
            controls.append(dict(signs=signs, miss=misses))
    return dict(
        controls=controls,
        **site,
        streams=[choice_stream(seed * 1000 + t) for t in range(100)],
        distance=[d[i] for i in range(30)],
        arrow=arrow,
        layouts=layouts,
        rows=rows,
        signs=[
            dict(
                node=i,
                to=arrow[i],
                direction={1: "E", -1: "W", 6: "S", -6: "N"}[arrow[i] - i],
                text="EXIT",
            )
            for i in layouts[2]
        ]
    )


if __name__ == "__main__":
    sites = (
        json.load(open(sys.argv[1]))
        if len(sys.argv) > 1
        else [garage(i) for i in range(30)]
    )
    if len(sites) != 30:
        raise ValueError("Expected 30 garages")
    for site in sites:
        g = site["graph"]
        if (
            len(g) != 30
            or any(
                not adj
                or len(set(adj)) != len(adj)
                or any(
                    j not in range(30)
                    or i not in g[j]
                    or abs(i // 6 - j // 6) + abs(i % 6 - j % 6) != 1
                    for j in adj
                )
                for i, adj in enumerate(g)
            )
            or len(distances(g)) != 30
        ):
            raise ValueError("Expected a connected 6 by 5 grid")
        d = distances(g)
        if len(site["view"]) != 30 or any(
            i not in observers
            or any(
                j != i and (j not in g[i] or j == 5 or min(g[j], key=d.get) != i)
                for j in observers
            )
            for i, observers in enumerate(site["view"])
        ):
            raise ValueError("Visibility must follow the approach to a sign")
    Path("output").mkdir(exist_ok=True)
    data = [solve(s, i) for i, s in enumerate(sites)]
    json.dump(data, open("output/results.json", "w"), separators=(",", ":"))
    # The page walks every route again, so it needs the numbers but not the paths.
    kept = "graph view pillars streams distance arrow layouts controls".split()
    pages = [
        dict(
            {k: a[k] for k in kept},
            rows=[{k: r[k] for k in ("miss", "wrong", "extra")} for r in a["rows"]],
        )
        for a in data
    ]
    Path(__file__).with_name("garages.json").write_text(
        json.dumps(pages, separators=(",", ":")) + "\n"
    )
    print(
        "Random control miss %",
        statistics.mean(c["miss"] for a in data[20:] for c in a["controls"]),
    )
    for group in (data[:20], data[20:]):
        for k in range(9):
            runs = [r for a in group for r in a["rows"][k]["runs"]]
            print(
                k,
                *[
                    round(statistics.mean(x), 2)
                    for x in (
                        [100 * (z == None) for _, _, z in runs],
                        [w for _, w, _ in runs],
                        [z for _, _, z in runs if z != None],
                    )
                ]
            )
