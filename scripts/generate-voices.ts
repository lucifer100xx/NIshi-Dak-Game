import 'dotenv/config';
import type { ChapterId } from '../src/game/types.ts';
import type { VoiceCharacterId } from '../src/voice/voiceTypes.ts';
import { auditVoiceAssets, runVoiceGenerationBatch, scanAndSyncManifest } from './voicePipeline.ts';

function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (const raw of argv) {
    if (raw.startsWith('--')) {
      const [k, v] = raw.slice(2).split('=');
      args[k] = v === undefined ? true : v;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.audit) {
    const report = await auditVoiceAssets();
    console.log('=== NISHI AUDIO AUDIT REPORT ===');
    console.log(`Total Discovered Lines: ${report.totalLines}`);
    console.log(`Valid Generated MP3s:   ${report.validGenerated}/${report.totalLines} (${Math.round(report.totalBytes / 1024)} KB, ${report.totalDurationSec}s)`);
    console.log(`Missing / Pending:      ${report.missingOrPending.length}`);
    console.log(`Failed:                 ${report.failedIds.length}`);
    console.log(`Missing Inner Thoughts: ${report.missingInnerMonologues.length}`);
    console.log(`Missing NPC Lines:      ${report.missingNpcLines.length}`);
    console.log(`Duplicate IDs:          ${report.duplicateIds.length}`);
    console.log(`Invalid Files:          ${report.invalidFiles.length}`);
    console.log(`Voice ID Mismatches:    ${report.voiceIdentityMismatches.length}`);
    if (report.missingOrPending.length > 0) {
      console.log('Missing IDs:', report.missingOrPending.join(', '));
    }
    if (report.invalidFiles.length > 0) {
      console.log('Invalid Files:', report.invalidFiles);
    }
    return;
  }

  if (args.scan) {
    const manifest = await scanAndSyncManifest();
    console.log(
      `[NISHI Voice Scan] Discovered ${manifest.stats.totalLines} dialogues | Generated: ${manifest.stats.generatedCount} | Pending: ${manifest.stats.pendingCount} | Failed: ${manifest.stats.failedCount}`,
    );
    const bySpeaker: Record<string, number> = {};
    const byChapter: Record<string, number> = {};
    for (const e of manifest.entries) {
      bySpeaker[e.speaker] = (bySpeaker[e.speaker] ?? 0) + 1;
      byChapter[e.chapter] = (byChapter[e.chapter] ?? 0) + 1;
    }
    console.log('By Speaker:', bySpeaker);
    console.log('By Chapter:', byChapter);
    return;
  }

  // Test batch: 1 Arif, 1 Maya, 1 Dadi, 1 Nishi imitating Maya
  if (args['test-batch']) {
    const manifest = await scanAndSyncManifest();
    const picks: string[] = [];
    for (const sp of ['arif', 'maya', 'dadi', 'nishi'] as VoiceCharacterId[]) {
      const found = manifest.entries.find((e) => e.speaker === sp);
      if (found) picks.push(found.id);
    }
    console.log(`[NISHI Voice Test Batch] Targeting ${picks.length} clips:`, picks.join(', '));
    const res = await runVoiceGenerationBatch({
      ids: picks,
      force: Boolean(args.force),
      concurrency: 2,
      onProgress: (p) => {
        console.log(
          `  [${p.completedInBatch}/${p.totalInBatch}] ${p.currentId} -> ${p.status}` +
            (p.durationSec ? ` (${p.durationSec}s, ${Math.round((p.fileSizeBytes ?? 0) / 1024)}KB)` : '') +
            (p.error ? ` | ERR: ${p.error}` : ''),
        );
      },
    });
    console.log(
      `[Test Batch Complete] Generated: ${res.generatedNow}, Failed: ${res.failedNow}, Total Generated: ${res.manifest.stats.generatedCount}/${res.manifest.stats.totalLines}`,
    );
    if (res.failedNow > 0) process.exitCode = 1;
    return;
  }

  const chapter = typeof args.chapter === 'string' ? (args.chapter as ChapterId | 'global') : undefined;
  const character = typeof args.character === 'string' ? (args.character as VoiceCharacterId) : undefined;
  const ids = typeof args.id === 'string' ? args.id.split(',').map((s) => s.trim()) : undefined;
  const limit = typeof args.limit === 'string' ? parseInt(args.limit, 10) : undefined;
  const force = Boolean(args.force);
  const concurrency = typeof args.concurrency === 'string' ? parseInt(args.concurrency, 10) : 2;

  console.log('[NISHI Voice Pipeline] Starting automated Gemini TTS generation...');
  const res = await runVoiceGenerationBatch({
    chapter,
    character,
    ids,
    limit,
    force,
    concurrency,
    onProgress: (p) => {
      console.log(
        `  [${p.completedInBatch}/${p.totalInBatch}] ${p.currentId} -> ${p.status}` +
          (p.durationSec ? ` (${p.durationSec}s, ${Math.round((p.fileSizeBytes ?? 0) / 1024)}KB)` : '') +
          (p.error ? ` | ERR: ${p.error}` : ''),
      );
    },
  });

  console.log(
    `[NISHI Voice Pipeline Done] Targeted: ${res.totalTargeted} | Generated Now: ${res.generatedNow} | Failed: ${res.failedNow} | Overall: ${res.manifest.stats.generatedCount}/${res.manifest.stats.totalLines} (${Math.round(res.manifest.stats.totalBytes / 1024)} KB, ${res.manifest.stats.totalDurationSec}s total)`,
  );
  if (res.failedNow > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[NISHI Voice Pipeline Fatal]', err);
  process.exit(1);
});
