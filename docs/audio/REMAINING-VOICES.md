# Remaining dialogue recordings

At the verified repository tree da1448b, 103 registered lines, 101 generated
assets present with exactly matching manifest byte sizes, 2 pending, zero
generated-file size mismatches. The extra legacy Arif MP3 is not registered
and is intentionally preserved. The two missing files are Rahim's optional
Prologue tea-stall conversation, not blocking story dialogue. This is a
manifest/tree verification, not a new listening assessment of all 101 files.

The established pipeline uses Gemini TTS with the assigned Charon voice for
villager_elder. Generate only these pending IDs in a full authorized checkout
with the existing securely configured GEMINI_API_KEY. Do not regenerate the
other recorded clips or store a key in Git:

```sh
npm run generate:voices -- --id=rahim_pro_tea_01,rahim_pro_tea_02 --concurrency=1
npm run audit:voices
```

Validate the two new Bengali recordings (exact words, speaker consistency,
duration, clean ending, no background music) before committing the generated
MP3s and synchronized manifest. Use the existing subtitle fallback while
generation is unavailable. Avoid using a replacement voice just to increase
coverage.
