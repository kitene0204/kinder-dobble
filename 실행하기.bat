@echo off
chcp 65001 > nul
echo 찾았다 톡! 도블 놀이를 시작합니다...
start "" http://127.0.0.1:4173
node server.mjs
pause
