# Current

Explore which themes are rising among English-language posts in the public Bluesky stream. See counts, inspect matched terms, and compare adjacent time windows. The bundled replay contains only aggregates. Live mode contacts Bluesky only when selected.

![Current desktop](docs/focus.jpg)

[Phone layout](docs/focus-phone.jpg) · [Verification and limits](DATA.md)

## Run locally

From this folder run `python3 -m http.server 3008 --bind 127.0.0.1 --directory web` and open [Current](http://127.0.0.1:3008/). Stop with Control-C. No packages, accounts or build. Use a modern browser. Node 24 runs the offline suite with `node --test`. To refresh the offline recording, run `node capture.mjs`. The collector requests a 30-minute window ending ten seconds before the latest ten-second boundary. Only a completed recording replaces the saved aggregate.

See the [data flow](DESIGN.md) and [implementation plan](PLAN.md).

For an opt-in terminal smoke test run `node check-live.mjs`. It uses the same connection and aggregates as the browser. It exits after receiving recent complete bins or after 45 seconds.

## Try it

1. Open Connections and choose Fastest rising. In the saved five-minute sample, Games rose by 20 posts. Select it to see 15 posts that also mentioned Film & TV. [See the graph](docs/connections.jpg).
2. Compare original posts with replies. Switch to 10 minutes and export the underlying counts. The first part of the recording lacks an earlier window, so the change column reads N/A.
3. Select Go live. The recording stays visible during catch-up. Drag the time slider to inspect earlier activity, choose Latest to resume following, then Use recording to disconnect. No paid service is required.

## Interface checks

[Desktop](docs/focus.jpg) · [Phone](docs/focus-phone.jpg) · [Earlier interaction](docs/atlas-action.jpg)
