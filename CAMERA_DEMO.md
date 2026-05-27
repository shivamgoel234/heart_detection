# VitalScan AI Camera Demo

## Phone Demo Requirement

Mobile browsers require a secure origin for camera access. For the hackathon phone demo, deploy the app to an HTTPS URL and open that URL on the phone.

Local development still works at:

```bash
npm start
```

Then open:

```text
http://127.0.0.1:4173
```

## Demo Flow

1. Open the HTTPS app URL on a phone.
2. Go to Scan.
3. Choose Heart Rate or Full Scan.
4. Allow camera permission.
5. Place a fingertip gently over the rear camera.
6. Wait for the live PPG waveform and quality score to stabilize.
7. Complete the scan.
8. Show the backend-saved result in Results or History.

## Accuracy Note

Heart rate uses camera PPG signal extraction. SpO2, stress, breathing rate, and blood pressure are experimental wellness estimates derived from the same signal. This app is not a medical device and does not provide diagnosis.
