# VTEX Webhook Proxy Service

A simple Node.js service that acts as a proxy to forward VTEX payment callbacks. This solves the VTEX IO security restriction that prevents apps from making arbitrary HTTPS requests.

## Why This Exists

VTEX IO apps cannot make HTTPS POST requests to arbitrary URLs due to platform security. This proxy service:
1. Runs outside VTEX IO (can be deployed anywhere)
2. Receives webhook requests from your VTEX app
3. Forwards them to VTEX callback URLs
4. Returns the response back to your app

## Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Start server
npm start

# Or use nodemon for auto-reload
npm run dev
```

The server will start on `http://localhost:3000`

### Testing Locally

```bash
# Health check
curl http://localhost:3000/health

# Test callback forwarding
curl -X POST http://localhost:3000/webhook/callback \
  -H "Content-Type: application/json" \
  -d '{
    "callbackUrl": "https://juspaypartnerbr.myvtex.com/_v/api/test-suite/callback/xxx/yyy/zzz",
    "paymentId": "test-123",
    "status": "approved",
    "authorizationId": "auth-456",
    "tid": "tid-789",
    "nsu": "nsu-012",
    "code": "200",
    "message": "Payment approved"
  }'
```

## Deployment Options

### Option 1: ngrok (Fastest for Testing)

```bash
# Install ngrok: https://ngrok.com/download

# Start your server
npm start

# In another terminal, expose it
ngrok http 3000

# Copy the https URL (e.g., https://abc123.ngrok.io)
# Use https://abc123.ngrok.io/webhook/callback in your VTEX app
```

### Option 2: Deploy to Render.com (Free, Recommended)

1. Push this code to GitHub
2. Go to https://render.com
3. Create new "Web Service"
4. Connect your GitHub repo
5. Settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment**: Node
6. Deploy!
7. Use the provided URL: `https://your-service.onrender.com/webhook/callback`

### Option 3: Deploy to Railway.app (Free)

1. Push code to GitHub
2. Go to https://railway.app
3. "New Project" → "Deploy from GitHub"
4. Select your repo
5. Railway auto-detects Node.js
6. Use URL: `https://your-service.up.railway.app/webhook/callback`

### Option 4: AWS Lambda (Serverless)

Create a Lambda function with this code and API Gateway trigger.

### Option 5: Heroku

```bash
# Install Heroku CLI
heroku create vtex-webhook-proxy
git push heroku main
```

## API Endpoints

### `POST /webhook/callback`

Forward a single callback to VTEX.

**Request Body:**
```json
{
  "callbackUrl": "https://juspaypartnerbr.myvtex.com/_v/api/...",
  "paymentId": "abc-123",
  "status": "approved",
  "authorizationId": "auth-456",
  "tid": "tid-789",
  "nsu": "nsu-012",
  "code": "200",
  "message": "Payment approved"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Callback forwarded successfully",
  "vtexStatus": 200,
  "vtexData": { ... },
  "duration": "145ms"
}
```

### `POST /webhook/batch`

Forward multiple callbacks at once.

**Request Body:**
```json
{
  "callbacks": [
    {
      "callbackUrl": "https://...",
      "paymentId": "payment-1",
      "status": "approved",
      ...
    },
    {
      "callbackUrl": "https://...",
      "paymentId": "payment-2",
      "status": "denied",
      ...
    }
  ]
}
```

### `GET /health`

Health check endpoint.

## Environment Variables

Optional environment variables:

```bash
PORT=3000                    # Server port (default: 3000)
LOG_LEVEL=info              # Logging level
```

## Security Considerations

**For Production:**

1. **Add API Key Authentication**:
```javascript
app.use((req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (apiKey !== process.env.API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});
```

2. **Add Rate Limiting**:
```javascript
const rateLimit = require('express-rate-limit');
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);
```

3. **Add Request Validation**:
Use libraries like `joi` or `express-validator` to validate incoming requests.

4. **Add CORS Restrictions**:
```javascript
app.use(cors({
  origin: ['https://juspaypartnerbr.myvtex.com']
}));
```

## Monitoring

The service logs all requests with:
- Timestamp
- Callback URL
- Payment ID
- Status
- Response time
- Errors (if any)

Monitor these logs in your deployment platform.

## Troubleshooting

### Service not reachable from VTEX

- Make sure your deployment is on HTTPS (required by VTEX)
- Check firewall rules
- Verify the URL is publicly accessible

### Callbacks failing

- Check the logs for error details
- Verify the callbackUrl is correct
- Ensure VTEX callback endpoint is accessible
- Check request/response formats

### Timeout errors

- Default timeout is 30 seconds
- If VTEX is slow, increase timeout in axios config
- Check network connectivity

## License

MIT
