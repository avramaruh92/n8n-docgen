# Record with: vhs assets/demo.tape   (from the repo root, after npm run build)
# Uses the generic sample workflows in examples/workflows.

Output assets/demo.gif

Set Shell bash
Set FontSize 16
Set Width 1420
Set Height 620
Set Padding 22
Set Theme "Catppuccin Mocha"
Set TypingSpeed 35ms
Set WindowBar Colorful

Hide
Type `export PS1='$ ' P="$PWD"; alias n8n-docgen="node $P/dist/cli.js"; cd "$(mktemp -d)" && cp -r "$P/examples/workflows" workflows`
Enter
Type "clear"
Enter
Show

Type "ls workflows"
Enter
Sleep 1500ms
Type "n8n-docgen workflows"
Sleep 400ms
Enter
Sleep 2500ms
Type "sed -n '/## Triggers/,/## Execution/p' docs/workflows/daily-sales-report.md"
Sleep 400ms
Enter
Sleep 4500ms

Type "clear"
Enter
Type "# someone moves the report to 08:30 in n8n, exports it, forgets the docs"
Enter
Hide
Type `perl -pi -e 's/"triggerAtHour": 7/"triggerAtHour": 8/' workflows/daily-sales-report.json`
Enter
Show
Sleep 1s
Type "n8n-docgen workflows --check"
Sleep 400ms
Enter
Sleep 3s
Type "n8n-docgen workflows && grep 'Every day' docs/workflows/daily-sales-report.md"
Sleep 400ms
Enter
Sleep 4s
