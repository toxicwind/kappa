with open('/home/toxic/nim-omnibus.sh','r') as f:
    c = f.read()

old = "local n; n=$(grep -cE 'nvapi-|nvcf-|bak-' \"$HOME/.bash_history\" 2>/dev/null"
new = "local n; n=$(grep -cE 'nvapi-|nvcf-|bak-' \"$HOME/.bash_history\" 2>/dev/null); n=${n:-0}"

if old in c:
    c = c.replace(old, new)
    with open('/home/toxic/nim-omnibus.sh','w') as f:
        f.write(c)
    print('FIXED')
else:
    print('PATTERN NOT FOUND')
    lines = c.split('\n')
    for i, line in enumerate(lines):
        if 'grep -cE' in line:
            print(f'Line {i+1}: {repr(line)}')
