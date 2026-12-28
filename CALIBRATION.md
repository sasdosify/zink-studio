# Calibration guide

## Status

ZINK Studio does not fabricate calibration measurements. The in-app profile is an approximate, uncalibrated profile until real samples are measured.

## Quick workflow

1. Use a high-quality, neutral test chart.
2. Print it through Xiaomi Home without additional app-side enhancement.
3. Measure with a calibrated scanner or colorimeter when possible.
4. Import the measured CIELAB or XYZ data.
5. Build a forward and inverse printer model.
6. Verify with independent samples.

## Camera limitations

Phone cameras apply automatic white balance, HDR, tone mapping and compression. Camera-based measurements are approximate. Prefer a calibrated scanner or colorimeter.

## Future LUT data

A later measured profile should store metadata, calibration date, paper, conditions and the 17³/33³/65³ LUT representation. Forward and inverse mappings must remain separate.
