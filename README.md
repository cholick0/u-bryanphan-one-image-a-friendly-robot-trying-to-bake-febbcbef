# One Image: A Friendly Robot Trying to Bake Bread

[![make.fun](https://make.fun/badge/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef.svg)](https://make.fun/bounty/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef)
[![rank](https://make.fun/badge/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef/cholick0/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef/rank.svg)](https://make.fun/bounty/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef)
[![reward](https://make.fun/badge/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef/cholick0/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef/reward.svg)](https://make.fun/bounty/u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef)

Entry for the make.fun bounty **"One Image: A Friendly Robot Trying to Bake Bread"** (`u-bryanphan-one-image-a-friendly-robot-trying-to-bake-febbcbef`).

`main.ts` (Node 22, standard library only, no embedded image data) renders one
1024x1024 PNG procedurally at 2x and box-downsamples it: a tiny, earnest
kitchen robot dusted in flour, chef hat squashed crooked, proudly hoisting a
hilariously lopsided sourdough loaf overhead like a trophy — pinched at one
end, drooping enormously at the other, steam curling off the scored crust.
One foot is kicked up in triumph; a single sweat drop flies.

Run locally:

```sh
mkdir -p out && OUTPUT_DIR=out node main.ts   # writes out/entry.png
```

Without `OUTPUT_DIR` it writes `/output/entry.png`.
