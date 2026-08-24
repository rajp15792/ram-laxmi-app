# 📱 Complete Guide: Publish & Run Ram Laxmi Agri App on Android 24/7

This guide explains how to **publish your application to the cloud** so it runs **24 hours a day, 7 days a week on all Android phones** even when your laptop is completely closed and powered off.

---

## 🌾 Professional Mobile & App Features Included

1. **📲 1-Tap Android App Installation (PWA)**:
   - Contains a Progressive Web App (PWA) manifest with custom Ram Laxmi Agriculture app icon.
   - Installs directly on any Android smartphone like a native app from the Play Store without needing to download large APK files.
2. **📸 Workplace Selfie Attendance Check-in**:
   - Employees take a selfie from the farm/workplace site.
   - Owner Rohit receives an instant notification with photo preview to approve as Present, Half Day, or Reject.
3. **📅 Monthly Color-Coded Attendance Calendar**:
   - 🟩 **Green**: Present (हजर)
   - 🟥 **Red**: Absent (गैरहजर)
   - 🟨 **Yellow**: Half Day (अर्धा दिवस)
   - 🟦 **Blue**: Selfie Pending Approval
4. **💰 Advance Payment Tracking (उचल) & Auto-Deductions**:
   - Advance payments are tracked and automatically subtracted from weekly/monthly wages:
     $$\text{Net Salary} = \text{Gross Earnings} - \text{Advance Deductions}$$
5. **📱 1-Click WhatsApp Salary Slip Sharing**:
   - Directly sends a formatted Marathi/English pay slip to the worker's WhatsApp.
6. **🖨️ Professional PDF / Print Salary Voucher**:
   - Official salary slip with company details, attendance breakdown, and signature lines.
7. **🚜 Module 2: Client Project Deals & Deadline Tracking**:
   - Track client contracts, farm addresses, deal payments, advance received, and due balances.

---

## 🚀 3 Simple Steps to Publish Online (Free 24/7 Hosting)

### 🔹 Method A: 1-Click Automatic Push (Easiest)

1. Go to **[GitHub.com](https://github.com)** and create a new repository (name it anything you want, e.g. `ram-laxmi-agri` or `my-agri-app`).
2. Copy your GitHub repository link (e.g. `https://github.com/YOUR_USERNAME/ram-laxmi-agri.git`).
3. Open the project folder `C:\Users\RAJVARDHAN\.gemini\antigravity\scratch\ram-laxmi-agri` on your computer.
4. **Double-click `publish_to_github.bat`** and paste your GitHub repository link when prompted. It will upload everything automatically in 5 seconds!

---

### 🔹 Method B: Manual Git Commands

If you prefer using the terminal, run:

```powershell
cd C:\Users\RAJVARDHAN\.gemini\antigravity\scratch\ram-laxmi-agri
git add .
git commit -m "Publish Ram Laxmi Agri App"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git branch -M main
git push -u origin main
```

---

## 🌐 Deploying to Render.com (100% Free 24/7 Cloud)

Once your code is on GitHub:

1. Open **[Render.com](https://render.com)** and log in with your GitHub account.
2. Click the blue **"New +"** button $\rightarrow$ Select **"Web Service"**.
3. Choose your repository from the list.
4. Verify the settings:
   - **Name**: `ram-laxmi-agri` (or your chosen name)
   - **Language / Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Instance Type**: `Free`
5. Click **"Deploy Web Service"**.

Within 2 minutes, Render will give you a live website link:
👉 **`https://ram-laxmi-agri.onrender.com`** *(or your custom name)*

---

## 📲 How to Install as an App on Android Phones

1. Open your live Render link (e.g. `https://ram-laxmi-agri.onrender.com`) in **Google Chrome** on your Android phone.
2. Tap the **3 vertical dots ($\vdots$)** in the top-right corner of Chrome.
3. Tap **"Add to Home screen"** or **"Install App"**.
4. The **Ram Laxmi Agriculture Services** app icon will appear on your phone's home screen!
5. Now, you and your workers can open the app directly from your phone's home screen anytime, **even when your laptop is turned off!**

---

## 🔑 Login Credentials

| Role | Login Portal | Username / ID | Password |
| :--- | :--- | :--- | :--- |
| **Owner** | Ram Laxmi Agriculture Services | `Rohit` | `1234` |
| **Employee** | Ram Laxmi Kamgar Login | *Worker Phone Number* | *Set by Owner Rohit* |
