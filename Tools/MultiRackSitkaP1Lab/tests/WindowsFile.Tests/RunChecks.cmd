@echo off
setlocal DisableDelayedExpansion
set "rc=2"
cd /d "%~dp0" || goto missing
if not exist "Required.txt" goto missing
for /f "usebackq delims=" %%F in ("Required.txt") do if not exist "%%F" goto missing
echo Checking the simulator. Please wait until the summary appears.
>Results.txt echo Checks started. If the summary is missing, the runner stopped early.
WindowsFile.Tests.exe >Results.tmp 2>Errors.txt
set "rc=%errorlevel%"
findstr /b /c:"SUMMARY " Results.tmp >nul
if errorlevel 1 goto crashed
if not "%rc%"=="0" >>Results.tmp echo Checks failed. Runner exit code %rc%.
goto report
:crashed
>>Results.tmp echo ERROR The runner crashed or stopped early. Summary missing. Exit code %rc%.
if "%rc%"=="0" set "rc=2"
:report
for %%F in (Errors.txt) do if %%~zF GTR 0 >>Results.tmp echo See Errors.txt locally. It may contain private information.
move /y Results.tmp Results.txt >nul || goto missing
type Results.txt
echo Please return only Results.txt to the developer.
goto finish
:missing
echo Missing files or inaccessible folder. Please extract everything first, then run this file again.
set "rc=2"
:finish
if /i not "%~1"=="--unattended" pause
exit /b %rc%
