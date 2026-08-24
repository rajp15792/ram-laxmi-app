# 🌾 Ram Laxmi Agriculture Services & Kamgar Portal
### राम लक्ष्मी कृषी सेवा व कामगार पोर्टल

A digital agriculture workplace and attendance management web application with dual login portals for **Owner (Rohit)** and **Employees (Kamgars)**.

---

## 🌟 Key Features
1. **Owner Portal ("Ram Laxmi Agriculture Services")**:
   - **Login**: ID `Rohit` | Password `1234`
   - Real-time on-site workers dashboard
   - Live workplace selfie attendance approval queue
   - Module 1: Staff management, manual attendance marking & color-coded monthly calendar (🟩 Present, 🟥 Absent, 🟨 Half Day, 🟦 Pending)
   - Advance payment tracking (उचल) with automatic wage deduction
   - Module 2: Client & agricultural contract management

2. **Employee Portal ("Ram Laxmi Kamgar login")**:
   - **Login**: Phone Number / ID & Password set dynamically by Owner
   - Live workplace selfie check-in via Android phone camera
   - Salary status, gross wages, advance deducted & net take-home pay
   - Monthly attendance calendar

---

## 🚀 How to Deploy on GitHub & Run 24/7 on Mobile (Free Cloud Hosting)

Because this app uses a Node.js backend with live selfie upload and SQLite database, standard GitHub Pages alone cannot run the backend. 
To keep the website running on your Android phone **even when your laptop is turned off or closed**, deploy it for free using **GitHub + Render.com**:

### Step 1: Push Code to GitHub
1. Open [GitHub.com](https://github.com) and create a **New Repository** named `ram-laxmi-agri`.
2. In your project directory, run:
```bash
git init
git add .
git commit -m "Initial commit for Ram Laxmi Agri app"
git branch -M main
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/ram-laxmi-agri.git
git push -u origin main
```

### Step 2: Deploy to Render.com (100% Free Cloud - 24/7 Online)
1. Go to **[https://render.com](https://render.com)** and sign up / log in with your GitHub account.
2. Click **"New +"** -> Select **"Web Service"**.
3. Select your repository `ram-laxmi-agri`.
4. Configure the settings:
   - **Name**: `ram-laxmi-agri`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Plan**: `Free`
5. Click **"Create Web Service"**.

### Step 3: Open on Android Phone
Within 1-2 minutes, Render will provide a free live HTTPS URL (e.g. `https://ram-laxmi-agri.onrender.com`).
- Open that link on your Android phone anytime.
- You can add it to your phone's home screen as an App (tap 3 dots in Chrome -> **"Add to Home screen"**).
- It will work **24 hours / 7 days a week** even when your laptop is closed or turned off!

---

## 💻 Running Locally

```bash
# Install dependencies
npm install

# Run automated tests
npm test

# Start local server
npm start
```
Open `http://localhost:3000` in your browser.
