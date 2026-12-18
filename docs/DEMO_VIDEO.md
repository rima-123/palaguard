# Demo video: script and recording plan

Limit: **3 minutes** (official rule). Target 2:45. About 390 spoken words.

The rules say the video must show what the project does, who it is for, and where AWS fits, and that features not shown in the video do not count. So: show the AWS console, show the green "Connected to AWS" bar, and show every feature once.

## Before recording

1. Deploy to AWS (`docs/AWS_DEPLOYMENT.md`) and open the hosted app, or run the frontend locally against the deployed API. The bar under the header must be **green**.
2. In a second tab open the AWS console: CloudFormation stack `palaguard` → Resources; DynamoDB → Explore items; EventBridge → Scheduler → Schedules.
3. Delete all fields so the dashboard starts empty.
4. Browser at 1280 × 800, zoom 110%, bookmarks bar hidden. Have a phone-width window (DevTools device mode, 390 px) ready for one shot.
5. Check the live forecast for Agra, Hisar, Ludhiana and Churu beforehand. If one of them shows a real "Watch" or higher, use it for scene 2. That is your strongest shot.

## Script and scenes

| # | Time | Screen | Voice-over |
|---|---|---|---|
| 1 | 0:00–0:20 | Landing page. Slow scroll to the "same air temperature" comparison. | "Every winter, farmers in north India lose potato and mustard to frost on nights when the forecast said plus two degrees. The forecast was not wrong. It measures the air. Frost happens on the leaf, and on a clear, still night a leaf can be four degrees colder than the air. This is PalaGuard." |
| 2 | 0:20–0:50 | Quick check. Pick a location (search "Agra"), Potato, Vegetative. Data source **Live forecast**. Click Check. Show the three night cards and the source line "Open-Meteo". | "A farmer picks the field, the crop and its growth stage. PalaGuard pulls the real hourly forecast from Open-Meteo and estimates leaf temperature for the next three nights. This is live data for tonight." _(Say what it actually shows, for example "Tonight is safe, with a margin of six degrees.")_ |
| 3 | 0:50–1:25 | Switch data source to **Simulated: clear, calm, severe frost night**. Click Check. Point at the striped "Simulated weather" banner. Hover along the chart through the shaded window. | "To show a dangerous night, I am switching to a simulated scenario. It is labelled on screen and in the API response. Air only falls to plus one point two, but with three percent cloud and almost no wind, the leaves reach minus two. Potato is damaged at minus one. The shaded band is the frost window, four to seven in the morning. And it is black frost: no visible ice, no warning." |
| 4 | 1:25–1:45 | Scroll to "What to do". Click the हिंदी toggle. Pause one second on the Hindi plan. | "The plan has a deadline: irrigate lightly before today's sunset, cover the nursery, do not till. One tap switches everything to Hindi." |
| 5 | 1:45–2:05 | Toggle back to English. Save the field as "North plot". Open My fields. Click "Run evening check now". Alert appears. Quick cut to the 390 px phone view. | "Saved fields are checked automatically every day at three PM India time, while there is still daylight to act. I can trigger the same check now. The alert is stored and shown here. It works the same on a phone." |
| 6 | 2:05–2:40 | AWS console: (a) CloudFormation resources list; (b) EventBridge schedule showing `cron(0 15 * * ? *)` and Asia/Kolkata; (c) DynamoDB Explore items showing the `FIELD#` and `ALERT#` items just created; (d) one second of `backend/template.yaml` in VS Code. | "It is fully serverless on AWS. API Gateway routes requests to a Lambda function that runs the frost model. DynamoDB stores fields and alerts, with a TTL so alerts expire by themselves. EventBridge Scheduler triggers a second Lambda every afternoon. Here are the items we just created. Everything is defined in one SAM template with least-privilege IAM, and it runs inside the free tier." |
| 7 | 2:40–2:55 | "How it works" page, scroll past model steps to "Honest limits". End on the landing headline. | "There is no black box. Every constant in the model is published in the app, along with its limits. PalaGuard: know tonight's frost risk for your crop, before sunset. Team RANDOM." |

## Recording tips

- Record voice separately and lay it over the screen capture; it is much easier to hit the time.
- Keep the cursor still while speaking. Move, then talk.
- If you are over time, shorten scene 1 and the VS Code shot in scene 6. Do not cut scene 6 itself: "Built on AWS" is one of five judging criteria.
- If you did not deploy, say so plainly ("running in local demo mode with SAM") and show `sam build` output and the template instead of the console. Do not imply a deployment that does not exist.
- Upload as unlisted or public, then open the link in an incognito window to confirm it plays signed out.
