# Demo data

Everything here is **synthetic** and labelled as such.

- `synthetic-forecast-open-meteo-shape.json`: one severe-frost scenario in the JSON shape the Open-Meteo forecast API returns. Useful for reading the parser (`backend/src/weather.mjs`) or pointing `OPEN_METEO_FORECAST_URL` at a mock server.
- `sample-fields.json`: example bodies for `POST /fields`.

The three in-app "Simulated" scenarios are generated at request time by `backend/src/engine/scenarios.mjs`. Responses built from them carry `"simulated": true` and the UI shows a striped banner.
