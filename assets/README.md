# Splash

`splash-48x32.bin` is the existing InfiniFarm VMU splash bitmap, copied unchanged
from `splash_bitmap` in `infiniforge/infinifarm-vmu` commit
`a1c7df764b354c0fc0b31d8f5eaaabd86cf1c7ed`. It is 192 row-major bytes,
six bytes per row, MSB left. The build packs columns into 8×15/15/2 sprites.
The original VMU repository is unchanged.
