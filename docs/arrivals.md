# Arrivals and departures

![240 visitors at the moment most of them wait](arrivals.png)

The [arrivals](../arrival.html) page sends the same 240 synthetic visitors from a parking bay to a meeting room in three ways and shows where they wait.

| 5 arrivals a minute | On time | Late | Refused | Expired | Median | 90% within | Mean lift wait |
|---|---:|---:|---:|---:|---:|---:|---:|
| everyone at the desk | 43 | 167 | 15 | 15 | 15:31 | 21:50 | 1:13 |
| register ahead | 205 | 5 | 15 | 15 | 6:41 | 8:39 | 1:19 |
| ahead, lifts in turns | 208 | 2 | 15 | 15 | 6:14 | 8:14 | 0:53 |

The desk fails because its three clerks can take about 3.9 visitors a minute (46 s each) and five arrive. At three a minute the ways differ little: 203, 207 and 209 on time. Registering ahead sends people to the lifts sooner, so the lift wait grows. Lifts in turns carry six people every 45 s instead of twelve every 90 s; most visitors gain, but #210 needs 7:25 instead of 6:40.

## Model

- Arrival gaps are exponential, walking speeds 85–115% of the setting. The walk is 300 m: 120 m to the lift, 64 m across the lobby and 116 m upstairs.
- The parking lift leaves every 60 s with 8 places and rides 18 s. The office lifts ride 35 s. Whoever comes first goes first.
- “Mixed” means 70% approved ahead, 24% confirmed by the host after 25–235 s and 6% refused. After 180 s without an answer a visit expires. Refused and expired visitors turn back at reception and are not counted as late.
- Times count only those who arrived. If nobody arrives there is no time, not zero.

One random seed is used, so there is no range of error.

## With a route from a plan

“Simulate arrivals on this route” on the plan check page replaces the 300 m. Only lengths and floor changes are passed on, inside the tab. A lift takes 10 s plus the height at 1.5 m/s, stairs the height at 0.32 m/s. A party can take 1, 2 or 3 places in the lift; a route with a width starts with 2 places and 0.9 m/s.

## Leaving

One car per party. A party leaves when the meeting ends or when it arrives, whichever is later; meetings end over 8 minutes. Cars that pay are not counted as waiting.

| Default, 16 s per car, ramp for 12 | Longest queue | 90% out within | Ramp full for |
|---|---:|---:|---:|
| 1 lane | 113 | 27:05 | 50:29 |
| 2 lanes | 17 | 2:01 | 4:50 |

## Speeds from totals

`observations.json` shows the format: total distance and time walked and total time at the desk for at least 20 trips, marked `synthetic: true`. The example sets 1.00 m/s and 34 s and moves the desk from 43 to 159 on time. The page takes totals only. Never enter individual records.
