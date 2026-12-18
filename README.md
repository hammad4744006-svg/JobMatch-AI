# JobMatch AI — AI-Based Job Recommendation System

A web app where a job seeker uploads a CV and gets jobs ranked by how well they match, and employers post jobs and see applicants ranked by match score.

## Sign in

The app is protected: opening `index.html` without signing in sends you to `auth.html`.
- **Sign up** as a Job seeker or an Employer, with a security question
- **Sign in**, with "Keep me signed in" (30 days) or for this browser session only
- **Forgot password**: answer your security question, then choose a new password
- 5 wrong tries lock sign-in for 30 seconds
- Passwords and answers are stored as PBKDF2-SHA256 hashes with a random salt, never as plain text
- **Demo account**: `demo@jobmatch.pk` / `Demo@1234` (or press "Enter with a demo account")

Note: accounts are kept in the browser (localStorage). In a real deployment this would move to a server with a database.

## How to run

1. Open the `AI JOB` folder.
2. Double-click `index.html` (or in VS Code, right-click it → **Reveal in File Explorer** → double-click).
3. The app opens in your browser. An internet connection is needed for fonts and the PDF/Word readers.

Tip: in VS Code you can install the **Live Server** extension, then right-click `index.html` → **Open with Live Server**.

## Features

**Job seekers**
- Upload a CV as PDF, Word (.docx) or text, or paste it
- Automatic profile extraction: name, skills, education, experience, email, phone
- Match score (0–100%) for every job, with matched and missing skills
- CV strength score with tips to improve the CV
- "Skills to learn next": most-requested missing skills, with YouTube and Coursera links
- Filter and sort results (city, job type, minimum match, newest, least experience)
- Save jobs, apply with a cover note, track applications (Submitted → Shortlisted → Interview → Hired / Rejected)
- Last results are remembered when you come back

**AI CV Scanner (camera)**
- Point the laptop/phone camera at a paper CV, or upload a photo of one
- Reads the text with OCR (Tesseract.js), then checks if the paper is really a CV
  (contact details, education, experience, skills, objective, projects, year ranges)
- Ordinary papers (letters, applications, receipts, notes) are rejected: "This is not a CV"
- Auto-detect mode keeps scanning the camera until a CV appears, then locks on it
- CV Assistant chat answers ONLY about the scanned CV: summary, skills, education,
  experience, best jobs, skills to learn, CV score and tips (English or Roman Urdu)
- Optional read-aloud of answers, and one click to find jobs for the scanned CV

**Employers**
- Post jobs with category, type, experience, salary and required skills (skill tags with suggestions)
- See applicants for each job, ranked by match score
- Change an applicant's status; the job seeker sees it in their Applications page
- Delete jobs

**Other**
- Home page with stats, categories and latest jobs
- Light and dark theme
- Works on mobile and desktop

## How the matching works

1. **Text extraction** — `cv-reader.js` reads text from PDF (pdf.js) and Word (mammoth.js).
2. **Skill extraction** — `matcher.js` checks the CV against a dictionary of ~70 skills and their aliases (e.g. "ReactJS" → React, "sklearn" → Scikit-learn).
3. **Scoring** — for each job:
   `score = 80 × (matched skills ÷ required skills) + 20 × experience fit`
4. **AI mode** — when the app runs online inside Claude, it sends the CV and job list to Claude, which also understands related skills and career direction and returns scores with a reason.

## Project structure

```
AI JOB/
├── auth.html         Sign in / sign up / forgot password page
├── index.html        Page layout (all screens)
├── css/
│   ├── style.css     Design, colours, light/dark theme
│   └── auth.css      Antique design of the sign-in page
├── js/
│   ├── auth.js       Accounts, password hashing, sessions, page guard
│   ├── auth-page.js  Sign-in page forms
│   ├── data.js       Sample jobs, categories, skill dictionary
│   ├── matcher.js    Profile extraction, match score, CV score, skill gap
│   ├── cv-reader.js  Reads PDF / DOCX / TXT CVs
│   ├── storage.js    Saves jobs, applications and saved jobs
│   ├── scanner.js    Camera, OCR, CV detection and CV-only assistant
│   └── app.js        Screens, buttons, forms and modal
└── README.md
```

## How CV detection works

`scanner.js → JM.detectCV(text)` gives points for each CV sign found in the scanned text:
contact details (20), education (16), experience (16), skills (16), objective/summary (8),
projects/certificates (8), languages/references (5), 3+ known skills (8), year ranges like 2021 – 2025 (5).
A paper is accepted as a CV only if it scores **50+** and has at least **two of education, experience and skills**.
The camera needs Chrome or Edge; allow camera permission when the browser asks.

## Data storage

Data is saved in the browser's **localStorage** (keys start with `jm_`). It stays after closing the browser, but only in that browser on that computer. To clear it: browser DevTools → Application → Local Storage → delete the `jm_` keys.

## Future work

- Backend with Python (Flask/Django) and a real database (MySQL / PostgreSQL)
- User accounts and login for job seekers and employers
- Importing real jobs from job portals through their APIs
- Email notifications when an application status changes
