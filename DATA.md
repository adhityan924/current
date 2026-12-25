# Data and limits

Source is the public [Bluesky Jetstream](https://bsky.network/docs/jetstream/) service using its [compatible subscribe endpoint](https://github.com/bluesky-social/jetstream-legacy#consuming-jetstream). No account is used. The collector processes post creation events by service timestamp. Edits and deletes do not rewrite past activity counts. Reposts, likes and account events do not qualify. The source can omit records.

Only posts declaring English in their language list qualify. The detector removes links and handles, normalizes case and counts each dictionary word once per post. Multiple words can match a topic and multiple topics can match a post. Each pair is counted once per matching post. No text, identifiers or profile data are included in the replay. Rankings represent activity within the sample. They do not measure unique people, sentiment or truth.

## Recording and transport

The saved sample covers 01:53:30 through 02:23:30 UTC on 23 December 2026. The end is exclusive. It contains 71,220 post creation events across 180 ten-second intervals. Of 49,705 posts tagged as English, 22,764 were original posts and 26,941 were replies. The ten topics matched 4,615 originals and 3,436 replies. The replay stores counts only. These totals describe the bundled file and will change if the recording is refreshed.

Live mode requests about 20 minutes of history and retains the latest 30 minutes in memory. A three-second allowance handles late arrivals. A short-lived set of author and record keys suppresses duplicates. The collector limits this set to 10,000 events per second bucket and counts late or excess events. Counts may be incomplete. A gap means that a ten-second interval contained no accepted events. A partially received interval can still contain data. Missing rows have blank counts in CSV, interrupt the small trend lines and disable change comparisons. The collector keeps the oldest interval until its replacement has passed the three-second allowance.

Once connected, the client leaves live mode if event timestamps fall more than ten seconds behind. Initial catch-up allows 30 seconds, with a 12-second timeout for silent sockets. The client retries interrupted connections after one, two and four seconds. Each retry requests a two-second overlap. A stale connection stops updating and the recording remains available. The lag shown in Data notes compares the latest event timestamp to the local clock. It is not a latency guarantee.

## Checks

Fifteen offline tests passed. They cover text matching, input validation, duplicate suppression, retention, comparison windows, graph geometry, export and simulated socket failures. A separate real socket check received 46,037 posts in 121 intervals with 406 ms of feed lag at the time of the check. No duplicate or discarded events were reported during that check.

The in-app browser ran the [recording](docs/stream.jpg), [connections](docs/connections.jpg) and [live feed at 390 pixels](docs/mobile.jpg). Verified playback, ranking, topic selection, filters, history, Latest and return to recording. The last ten minutes of replies contained 8,848 English replies and 1,151 matches. An independent comparison of the downloaded CSV matched every timestamp and count in the 60 recording intervals.

After the retention fix, a browser check reached live mode with 7,631 English posts in the five minutes ending 02:49 UTC. Home moved to the earliest window available. Latest returned to the same live counts and Use recording restored the saved 7,957-post window. Simulated socket tests cover the separate stale-feed and retry paths.

## Atlas

Co-occurrence means simultaneous dictionary matches in a post. Each point is one match up to 600 points per topic. Radius scales with the square root of volume relative to the busiest cluster, with a small minimum. Positions and point offsets are for legibility. Links are undirected. The strongest overlap is the largest pair count divided by the selected topic count in the same filtered window. Ties use the first recorded pair. The updated 16-test suite includes this denominator.
