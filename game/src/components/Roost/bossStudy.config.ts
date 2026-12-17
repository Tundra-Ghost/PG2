// Dedicated single-worker Vitest config. Individual hooks compile into the test
// graph only. Fail on source drift instead of silently reporting zero events.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['src/components/Roost/bossStudy.qa.ts'], maxWorkers: 1, testTimeout: 900000 },
  plugins: [
    {
      name: 'observe-roost-bosses',
      enforce: 'pre',
      transform(source, id) {
        if (!id.includes('/components/Roost/')) return;
        function patch(match: string, change: string) {
          if (source.split(match).length !== 2) throw Error('Boss study needs review: ' + match);
          source = source.replace(match, change);
        }
        function after(match: string, extra: string) {
          patch(match, match + '\n' + extra);
        }
        if (id.endsWith('/battle.ts')) {
          patch(
            'const a = free(b);\n      return a.length > 1 ? a : [];',
            'const a = free(b).filter(at=>probe.ratSquare(b,at)); return a.length > 1 ? a : [];',
          );
          patch(
            "spawn(b, 'pawn', nearby(b, at)[0]);",
            "spawn(b, 'pawn', nearby(b, at).find(square=>probe.ratSquare(b,square)));",
          );
          after('function ai(b: Battle, second = false) {', 'probe.reply(b);');
          after('function resolve(b: Battle, p: Fighter, to: number, second = false) {', 'probe.move(b,p,to);');
          after(
            'const threshold = bossThreshold(b, p);',
            'if(p.boss)probe.damage(b,p,n,cause.source,cause.reason);',
          );
          after('b.bossPhase = 2;', 'probe.phase(b);');
          after('function environment(b: Battle) {', 'probe.environment(b);');
          after('b.hazard = tag;', 'probe.warning(b,tag);');
          after('function rivals(b: Battle) {', 'probe.rivals(b);');
          after('  rivals(b);', 'probe.summons(b);');
          after("} else b.phase = 'enemy';\n  assess(b);", 'probe.step(current,b,from,to,moves);');
          after('if (p.boss || p.id === b.mark) score -= 2;', 'if(p.boss)score+=probe.bias(b);');
        } else if (id.endsWith('/balancePlayer.ts')) {
          after('function rank(p: Fighter, to: number) {', 'if(probe.focus(b,to))return 200;');
        } else if (id.endsWith('/balanceCampaign.ts')) {
          patch("let r = fresh('campaign', hero, 0,", "let r = fresh('campaign', hero, probe.difficulty,");
          patch(
            'if (r.winter) delete r.winter.marketVersion;',
            "if(r.winter?.marketVersion!==2)throw Error('Expected live shops');",
          );
          patch(
            'if (r.winter) delete r.winter.bossVersion;',
            "if (r.winter && import.meta.env.ROOST_BOSSES !== 'live') delete r.winter.bossVersion;",
          );
          patch('r = enter(r);', 'r = enter(probe.courier && !retries ? reserveCharge(r,true) : r);');
          patch('  fresh,', '  fresh, reserveCharge,');
          patch(
            "const result = simulate(b, style, style === 'direct' ? 'first' : 'aim');",
            "const result = b.spec.goal==='boss' ? probe.play(b,style,retries,simulate) : simulate(b, style, style === 'direct' ? 'first' : 'aim');",
          );
        } else return;
        return { code: "import {probe} from './bossProbe';\n" + source, map: null };
      },
    },
  ],
});
