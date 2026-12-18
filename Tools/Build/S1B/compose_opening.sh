#!/bin/bash
# Run from the checkout root with ImageMagick 7. Only the derived PNG is written.
set -eu
splash=Assets/ForestPrototype/Art/WoodlandUpgrade/Splash
# The untitled painting is source art only. It stays outside Resources so it is not packed into the Player.
source=$splash/Source
art=$splash/Resources
font=Assets/ForestPrototype/UI/Resources/Fonts/LiberationSerif-Regular.ttf
# Keep the entire lettering inside the common centre crop from 4:3 to 21:9.
magick "$source/CcfOpeningLandscape.png" \
  \( -size 2560x1440 xc:none -font "$font" \
     -fill '#f2d472' -pointsize 42 -kerning 22 -annotate +438+488 THE \
     -fill '#f7efd9' -pointsize 204 -kerning 0 -annotate +430+692 Continuous \
     -annotate +430+895 Cover \
     -pointsize 64 -kerning 38 -annotate +437+1012 FORESTER \
     -pointsize 53 -kerning 0 -annotate +438+1120 "Loading the woodland…" \
     \( +clone -background '#060e0a' -shadow 88x10+0+5 \) \
     +swap -background none -layers merge +repage \) \
  -geometry -20-15 -compose over -composite -strip -define png:exclude-chunk=date,time \
  "PNG24:$art/CcfOpeningTitle.png"
