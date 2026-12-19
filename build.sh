#!/bin/sh
# Concatenates src/ into one self-contained page at dist/index.html.
# The order matters: markup first, then the scripts in dependency order.
set -e
cd "$(dirname "$0")"
mkdir -p dist
out=dist/index.html
cat src/01-head.html src/02-tabs.html src/03-welcome.html src/04-landing.html \
    src/05-chat.html src/06-panel.html src/07-close.html > "$out"
echo '<script>' >> "$out"
cat src/10-core.js src/11-plan.js src/12-model.js src/13-tabs.js src/13b-plot.js \
    src/14-chat.js src/14b-slots.js src/15-flow.js src/15b-ai.js src/15c-talk.js \
    src/16-ui.js >> "$out"
printf '</script>\n</body>\n</html>\n' >> "$out"
wc -c "$out"
