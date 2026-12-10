@echo off
cd /d %~dp0
node hep-writeback.mjs --rollback rollback-422244.json --apply
pause
