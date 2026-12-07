import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    // Extension omitted on purpose — the packager appends .icns / .ico per
    // platform. Source artwork and the regeneration script live alongside it
    // in build/icons/.
    icon: 'build/icons/icon',
    // The Fuses plugin and asar-integrity step rewrite Info.plist *after*
    // Electron's own signature is applied, which invalidates it. macOS then
    // refuses to attribute TCC grants to the app, so reads under ~/Documents
    // (the default library dir) fail with EPERM and the library silently looks
    // empty. Signing here makes Forge re-sign at the end of packaging.
    //
    // `identity: '-'` is ad-hoc signing; `identityValidation: false` is required
    // with it, otherwise @electron/osx-sign goes looking for a real
    // "Developer ID Application" certificate in the keychain and signs nothing.
    // Replace with a real identity when you want a distributable build.
    osxSign: {
      identity: '-',
      identityValidation: false,
      optionsForFile: () => ({
        entitlements: 'build/entitlements.mac.plist',
      }),
    },
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({}),
    new MakerZIP({}, ['darwin']),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: 'src/main.ts',
          config: 'vite.main.config.ts',
          target: 'main',
        },
        {
          entry: 'src/preload.ts',
          config: 'vite.preload.config.ts',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.ts',
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      // Off deliberately. This fuse makes Chromium encrypt its cookie store via
      // OSCrypt, which keeps its key in the login keychain as "mindmap Safe
      // Storage". Because keychain items are bound to the exact code signature,
      // and every ad-hoc rebuild is a new signature, macOS prompted for
      // authorisation after each `npm run package`. MindMap loads no remote
      // content, has no logins and never calls safeStorage, so it was
      // encrypting an empty cookie jar. Turn this back on if the app ever loads
      // web content or stores credentials.
      [FuseV1Options.EnableCookieEncryption]: false,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
