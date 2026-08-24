@echo off
title Publish Ram Laxmi Agriculture Services App to GitHub
color 0A

echo ================================================================
echo   🌾 Ram Laxmi Agriculture Services & Kamgar Portal 🌾
echo   🚀 1-Click GitHub Publisher & Mobile Deployment Helper
echo ================================================================
echo.

echo [1/3] Checking Git status...
git status
echo.

set /p REPO_URL="Enter your GitHub Repository URL (e.g. https://github.com/YourUsername/ram-laxmi-agri.git): "

if "%REPO_URL%"=="" (
    echo.
    echo [ERROR] No GitHub URL entered. Exiting...
    pause
    exit /b
)

echo.
echo [2/3] Adding files and creating commit...
git add .
git commit -m "Publish: Ram Laxmi Agri App with PWA Android Mobile & Cloud Support"

echo.
echo [3/3] Setting remote and pushing to GitHub main branch...
git remote remove origin 2>nul
git remote add origin %REPO_URL%
git branch -M main
git push -u origin main

echo.
echo ================================================================
echo   🎉 SUCCESS! Code is published to GitHub.
echo.
echo   Next Step for 24/7 Mobile Online Access:
echo   1. Go to https://render.com -> Login with GitHub
echo   2. Click 'New +' -> 'Web Service' -> Select your repository
echo   3. Click 'Deploy Web Service'
echo   4. Open the generated HTTPS URL on your Android phone!
echo ================================================================
echo.
pause
