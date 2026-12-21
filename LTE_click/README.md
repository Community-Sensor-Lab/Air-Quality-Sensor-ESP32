# Serial LTE Modem for the LTE IoT 4 Click (nRF9160)

## Files
- `slm_lteiot4click_ncs3.0.2.hex`: Serial LTE Modem from nRF Connect SDK v3.0.2 (includes MCUboot). Flash it from address 0.
  - UART0: TX P0.29, RX P0.28, 115200 8N1, **no flow control**. Commands end with CR+LF.
  - Power and indicate pins are disabled. HTTP client is on, and the request path limit is raised from 256 to 768 characters so that Apps Script redirect URLs fit.
  - SHA-256: b99641f204324e098da6e9d8f97328d4c3d591c856e1944d35aaa89427f9dc1a
- `cmng_google_roots_sectag42.txt`: an AT%CMNG command that stores Google's GTS Root R1 and GTS Root R4 under security tag 42.
- `cmng_gts_root_r1_only_sectag43.txt`: a fallback that stores GTS Root R1 alone under tag 43.
- `click.overlay`, `click.conf`, `httpc_res_len.patch`: the files needed to rebuild it yourself.

## Flash
1. J-Flash Lite: target nRF9160_xxAA, SWD. Erase the chip, then program the .hex. The modem firmware (1.3.7) is kept.
2. Open a terminal (CoolTerm works well on a Mac) at 115200, with CR+LF line endings. Reset the click. It should print `Ready`.
3. Send `AT#XSLMVER`. The reply shows the NCS version and "LTEIoT4-click".

## Store the root certificates (once)
```
AT+CFUN=4
```
Send `cmng_google_roots_sectag42.txt` as a text file (CoolTerm: Connection > Send Text/Binary File). It should answer `OK`. Then check:
```
AT%CMNG=1,42
AT+CFUN=1
AT+CEREG?          (wait until the second number is 1 or 5)
AT+CCLK?           (the date must be correct, or certificate checks fail)
```

## Manual HTTPS POST to Apps Script
```
AT#XHTTPCCON=1,"script.google.com",443,42
  -> #XHTTPCCON: 1
AT#XHTTPCREQ="POST","/macros/s/<DEPLOYMENT_ID>/exec","","application/json",<N>
  -> #XHTTPCREQ: 1          (data mode: now send exactly N bytes, then +++ with no line ending)
{"id":"test","pm25":1.0}+++
  -> #XHTTPCREQ: 0
  -> HTTP/1.1 302 Moved Temporarily ... Location: https://script.googleusercontent.com/macros/echo?user_content_key=...&lib=...
AT#XHTTPCCON=0
```
For the example payload, `{"id":"test","pm25":1.0}` is 24 bytes, so N = 24. Make sure the terminal does not add CR or LF before `+++`.

The 302 is normal. doPost has **already run** by this point, so check the sheet. To read what doPost returned, request the Location URL with a GET:
```
AT#XHTTPCCON=1,"script.googleusercontent.com",443,42
AT#XHTTPCREQ="GET","/macros/echo?user_content_key=...&lib=..."
AT#XHTTPCCON=0
```

## If the TLS connection fails
- Check `AT+CCLK?` (the time must be valid) and `AT%CMNG=1` (tag 42 must be present).
- Try tag 43 (R1 only). For testing only, you can skip verification with `AT#XHTTPCCON=1,"script.google.com",443,42,0`.

## Rebuild
Using nRF Connect SDK v3.0.2 with the patch applied:
```
west build -b nrf9160dk/nrf9160/ns nrf/applications/serial_lte_modem -- -DEXTRA_DTC_OVERLAY_FILE=click.overlay -DEXTRA_CONF_FILE=click.conf
```
