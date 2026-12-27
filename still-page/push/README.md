# Daily reminders

An iPhone only shows a web app's notification when a server sends one. For testing, that server is a scheduled GitHub Action (`.github/workflows/still-page-reminder.yml`).

1. In the installed app: **Settings → Daily reminder → Turn on notifications**, then copy the code.
2. In this repository on GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Name `STILL_PAGE_PUSH`, value: the code. For several phones, put one code per line.
3. **Actions → Still Page reminder → Run workflow** sends a test right away.

Changed the time, or reinstalled the app? Copy the new code and update the secret.

The code holds the phone's push address, a signing key made on the phone, the time and the time zone. It cannot read anything; someone who had it could only send reminders to that phone. The push itself is empty, and the phone writes the message from its own data.

**Limits.** GitHub can skip a scheduled run when it is busy, so a reminder may occasionally be missed. GitHub also pauses schedules in public repositories after about 60 days without activity; re-enable it under Actions. A public launch needs a small real server instead.
