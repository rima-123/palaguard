# 20 questions a judge or Amazon interviewer might ask

Answers are written to be said aloud. Where the honest answer is "we have not done that", say so.

### Product and model

**1. Weather apps already show minimum temperature. What do you add?**
Forecast minimums are air temperature at 2 m. Frost damage depends on leaf temperature, which on clear, calm nights is several degrees lower. We estimate that leaf temperature and compare it with a threshold specific to the crop and its growth stage, then turn it into actions with a deadline.

**2. How exactly do you estimate leaf temperature?**
Per night hour: start from air temperature, subtract 0.5°C, then subtract up to 3.5°C more for radiative cooling. That extra amount is scaled by three factors between 0 and 1: clear sky (1 minus cloud fraction), calm (full effect at or below 0.5 m/s, none at or above 3 m/s) and air dryness (gap between air temperature and dew point, saturating at 8°C). If the result falls below the dew point, we keep only half of the excess, because condensation releases latent heat.

**3. Is the model validated?**
No. It is a physically motivated heuristic and its constants were set by reasoning, not fitted to data. We say so in the app. The next step is calibration against leaf temperature sensors and IMD station minimums.

**4. Where do the crop thresholds come from?**
They are indicative values in line with standard agronomy references such as FAO's frost protection manual and Kansas State's wheat freeze guide. They have not been reviewed by an agronomist and vary by variety. They live in one file, `engine/crops.mjs`, so they are easy to correct.

**5. Why no machine learning or LLM?**
Three reasons. We have no labelled frost-damage data to train on. The physics is well understood, so a transparent rule is a reasonable first model. And when the advice affects someone's income, being able to show exactly why the tool said "severe" matters more than a small accuracy gain.

**6. What are the risk bands and why those numbers?**
Margin is coldest leaf estimate minus crop threshold. Below 0 is severe, below 1.5 is high, below 3.5 is watch. The watch band is wide on purpose to absorb forecast error of a couple of degrees and variation within a field. For a warning system, a missed frost costs far more than a false alarm.

**7. What is black frost and how do you detect it?**
When air is very dry, the leaf drops below freezing without reaching the dew point, so no ice crystals form and there is no visible warning. We flag it when the coldest leaf estimate is at or below zero and the dew point is more than half a degree below it.

**8. Why don't you recommend smoke, which many advisories do?**
FAO's manual reports that smoke gives little protection, because smoke particles are poor at blocking long-wave radiation. It also adds to winter air pollution in exactly the region we target. We kept to low-cost measures with a clear physical basis: pre-sunset irrigation, covers, and not disturbing the soil.

**9. Why does the daily check run at 3 PM?**
The useful actions have to be finished before sunset, around 5:30 PM in December. Three o'clock leaves about two hours and uses a forecast that is only a few hours old.

### AWS and architecture

**10. Walk me through a request.**
The browser posts to API Gateway's HTTP API. It invokes the API Lambda with a version 2 event. The handler converts it to a plain request object and calls the router, which validates input, calls Open-Meteo, runs the frost engine and returns JSON. Routes for saved fields also read or write DynamoDB.

**11. Why HTTP API and not REST API?**
We only need routing, CORS and throttling. HTTP API provides those at lower cost and latency. We do not need API keys, usage plans or request transformation.

**12. Explain your DynamoDB design.**
One table. Partition key is `DEVICE#id`. Sort key is `FIELD#fieldId` or `ALERT#date#fieldId`. A single Query with a `begins_with` condition returns a device's fields or its alerts. The alert key makes the daily job idempotent, since a rerun overwrites the same item. A TTL attribute deletes alerts after seven days.

**13. The daily job uses a Scan. Isn't that a problem?**
At hackathon scale it is fine and we flagged it in the code. At scale we would add a sparse GSI keyed on a constant plus geohash, and fan out through SQS so each Lambda handles a bounded batch.

**14. How is IAM scoped?**
Each function has its own role. The API function can GetItem, PutItem, DeleteItem and Query on this one table. The scheduled function can Scan and PutItem on it. Neither can touch any other resource. The scheduler role can invoke only the one function.

**15. What happens when Open-Meteo is down or slow?**
Calls time out after 8 seconds and the API returns 502 with a specific error code, which the UI shows as "the weather service did not respond" with a retry button. In the batch job a failed field is counted and logged, and the loop continues. We do not cache forecasts yet, so there is no stale fallback.

**16. How do you handle time zones?**
We ask Open-Meteo for `timezone=auto`, so all timestamps are local to the field, and we work with those strings directly instead of JavaScript Date objects in server time. Nights are grouped by the evening date. We also request one past day so a check made after midnight still shows the night in progress.

**17. How does this scale to a million fields?**
Lambda and on-demand DynamoDB scale without changes. The real limits are the daily Scan (answer 13) and weather API calls. Forecast grid cells are kilometres wide, so we would group fields by cell; cost then follows area, not user count. We would also need a commercial or self-hosted weather source, because Open-Meteo's free tier is non-commercial.

**18. What does it cost to run?**
For a demo, effectively nothing: a few hundred Lambda invocations and DynamoDB requests, one scheduled run a day. There is no always-on compute, no NAT gateway and no provisioned capacity. API throttling caps runaway usage, and we set a budget alert.

### Engineering quality

**19. How did you test it, and what is not tested?**
29 backend tests cover the model, night splitting, validation, error mapping, the Lambda event adapter and the DynamoDB command shapes with a fake client. An HTTP smoke test exercises every endpoint and can be pointed at the deployed API. The frontend has strict type checking, lint and a few unit tests. Not covered: automated UI tests in the repo and accuracy validation of the model. _(Add: "We ran the smoke test against our deployed stack" once you have.)_

**20. What is the biggest weakness, and what would you do with one more week?**
Two things. Scientific: the model is unvalidated, so week one is a few cheap temperature probes in real fields and comparing predictions with what happened. Product: there is no login and alerts are in-app only, and a farmer will not open a dashboard at 3 PM. Cognito phone sign-in plus WhatsApp or DLT-registered SMS delivery is what would make it useful in practice.

### Likely follow-ups

- **"How much of this did you write yourselves?"** Be direct: AI tools were used heavily and are disclosed in the README; then show you understand it by explaining the model or the table design without notes.
- **"Why is the device id not a security problem?"** It is a limitation, not a feature. It prevents accidental mixing of data between browsers but is not authentication.
- **"Why hash routing?"** So the static build works on any host without rewrite rules.
