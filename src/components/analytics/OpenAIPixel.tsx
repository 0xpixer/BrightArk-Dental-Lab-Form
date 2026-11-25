import Script from 'next/script'

/**
 * OpenAI ads pixel. Public sign-in and sign-up pages only: the SDK listens to form input across the whole
 * document, so it must not load on pages that show patient data. Leave these pages with a full page load.
 */
export function OpenAIPixel() {
  return <Script id="openai-pixel" strategy="afterInteractive">{`!function(w,d,s,u){if(w.oaiq)return;var q=function(){q.q.push(arguments)};q.q=[];w.oaiq=q;var j=d.createElement(s);j.async=1;j.src=u;var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(j,f);}(window,document,"script","https://bzrcdn.openai.com/sdk/oaiq.min.js");oaiq("init",{pixelId:"XGk9zmtqws1hPxWqSivX2s",debug:true});`}</Script>
}
