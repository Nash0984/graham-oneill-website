import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const requireFromSite = createRequire(
  new URL('../artifacts/applied-policy-systems/package.json', import.meta.url),
);

/** Reuse the installed Cloudflare tooling, not a platform connector or a new SDK. */
export async function createDevelopmentMailer(createProxy) {
  const getProxy = createProxy || requireFromSite('wrangler').getPlatformProxy;
  let proxy;
  try {
    proxy = await getProxy({
      configPath: fileURLToPath(new URL('./development-mail.wrangler.toml', import.meta.url)),
      envFiles: [],
      persist: false,
      remoteBindings: true,
    });
    const binding = proxy.env.MAILER;
    if (!binding || typeof binding.fetch !== 'function') {
      throw new Error('Development mail binding is unavailable');
    }
    // The actual private mailer rejects GET before parsing, budgeting or sending.
    // This tests connectivity without sending email or changing recipient budgets.
    const probe = await binding.fetch('https://aps-mailer/', { method: 'GET' });
    await probe.body?.cancel();
    if (probe.status !== 405) throw new Error('Development mailer readiness check failed');
    return { mailer: binding, dispose: () => proxy.dispose() };
  } catch {
    if (proxy) await proxy.dispose().catch(() => {});
    throw new Error('Development mailer is unavailable; check Cloudflare authentication and the aps-mailer binding');
  }
}
