import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectInstallPlatform } from './installApp'

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  ipadOS: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidSamsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  instagramIOS: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101',
  wechatAndroid: 'Mozilla/5.0 (Linux; Android 14; V2227A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.49',
  facebookAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.0;]',
}

test('detects the install path for each browser', () => {
  assert.equal(detectInstallPlatform(UA.iphoneSafari), 'ios')
  assert.equal(detectInstallPlatform(UA.iphoneChrome), 'ios')
  assert.equal(detectInstallPlatform(UA.ipadOS, 5), 'ios')
  assert.equal(detectInstallPlatform(UA.macSafari, 0), 'mac-safari')
  assert.equal(detectInstallPlatform(UA.macChrome), 'desktop-chrome')
  assert.equal(detectInstallPlatform(UA.winEdge), 'desktop-edge')
  assert.equal(detectInstallPlatform(UA.winFirefox), 'unsupported')
  assert.equal(detectInstallPlatform(UA.androidChrome), 'android')
  assert.equal(detectInstallPlatform(UA.androidSamsung), 'android')
})

test('in-app browsers are told to open Safari or Chrome first', () => {
  assert.equal(detectInstallPlatform(UA.instagramIOS), 'in-app')
  assert.equal(detectInstallPlatform(UA.wechatAndroid), 'in-app')
  assert.equal(detectInstallPlatform(UA.facebookAndroid), 'in-app')
})
