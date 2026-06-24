@echo off
echo This script renames MobileNew -> mobile (run after closing VS Code if needed)
echo.

if exist "mobile\android" (
    echo Removing stale mobile\android...
    rd /s /q "mobile\android" 2>nul
    rd /s /q "mobile" 2>nul
    if exist "mobile" (
        echo WARNING: Could not delete stale mobile dir - close VS Code and retry
        pause
        exit /b 1
    )
)

if exist "MobileNew" (
    echo Renaming MobileNew -> mobile...
    rename "MobileNew" "mobile"
    echo Done. Mobile app is now at apps\mobile\
) else (
    echo MobileNew not found - already renamed?
)
echo.
echo Cleanup complete.
pause
