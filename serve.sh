#!/bin/sh
# Opens the assembled unit at http://127.0.0.1:8750/index.html  (add ?qa=1 for the QA panel)
cd "$(dirname "$0")" && python3 -m http.server 8750 --bind 127.0.0.1
