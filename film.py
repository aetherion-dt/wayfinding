from playwright.sync_api import sync_playwright
import subprocess

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport=dict(width=480, height=854), device_scale_factor=1.5)
    page.on("pageerror", lambda e: print(e))
    page.goto("http://127.0.0.1:8744/grid")
    page.wait_for_selector("#map g", timeout=3000)
    ev = page.evaluate
    ev(
        "pos=16;draw();document.body.className='movie';caption.innerHTML='<em>등간격 63%</em>　→　<b>최적화 6%</b><br>이 주차장의 미도달률 · 100회'"
    )
    page.screenshot(
        path="output/cover.png", clip=dict(x=0, y=0, width=480, height=853.33)
    )
    cmd = "ffmpeg -y -loglevel error -threads 1 -f image2pipe -framerate 12 -i - -an -vf crop=720:1280 -c:v libx264 -threads 2 -pix_fmt yuv420p -movflags +faststart output/short.mp4"
    with subprocess.Popen(cmd.split(), stdin=subprocess.PIPE) as proc:

        def shot(script, msg, count):
            ev(script + ";caption.innerHTML=" + repr(msg))
            frame = page.screenshot()
            for _ in range(count):
                proc.stdin.write(frame)

        shot(
            "pos=24;draw()",
            "주황은 등간격, 민트는 최적화<br>두 방문자를 따라가 보세요.",
            30,
        )
        for i in range(25):
            shot(
                f"pos=row(2).runs[2][0][Math.min({i},9)];draw({i+1})",
                "<b>민트 시점</b>　"
                + str(i)
                + " / 24 이동<br>"
                + (
                    "출구 도착! 주황은 계속 탐색 중"
                    if i >= 9
                    else "갈림길에서 표지를 만납니다."
                ),
                3,
            )
        shot(
            "pos=16;tap(16);tap(0)",
            "16번 표지를 0번으로 옮기면<br>이곳의 안내가 사라집니다.",
            36,
        )
        shot(
            "tap(0);tap(16)",
            "다시 16번으로 옮기면<br><b>북쪽 출구 안내가 보입니다.</b>",
            33,
        )
        shot(
            "resetLab();pos=16;draw()",
            "검증 10곳 평균 미도달률<br><em>등간격 41.5%</em>　→　<b>최적화 6.3%</b>",
            36,
        )
        shot(
            "site.selectedIndex=22;resetLab();trial=0;draw()",
            "P23에서는 오히려 악화<br>등간격 36% → 최적화 38%",
            36,
        )
    assert proc.returncode == 0
    b.close()
subprocess.run(
    "ffmpeg -y -loglevel error -threads 1 -i output/short.mp4 -t 9 -filter_threads 1 -vf fps=6,scale=360:640 -threads 1 output/preview.gif".split(),
    check=True,
)
