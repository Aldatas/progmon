import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#173E36" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="PROGMON" />
        <meta name="description" content="Design, practice, and reflect on personal guided meditations." />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icon.svg" />
        <style dangerouslySetInnerHTML={{ __html: 'html,body,#root{height:100%;margin:0}#root{display:flex;min-height:100%}body{background:#F5F2EA;overscroll-behavior:none}*{box-sizing:border-box}button,input,textarea{font:inherit}' }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
