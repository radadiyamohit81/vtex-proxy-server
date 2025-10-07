const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/', (req, res) => {
  console.log('[GET Request] Root endpoint (/) has been called');
  
  res.json({
    status: 'running',
    service: 'VTEX Webhook Proxy',
    version: '1.0.0'
  });
});

// Health check for monitoring
app.get('/health', (req, res) => {
  console.log('[GET Request] Health check endpoint (/health) has been called');
  
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

/**
 * Main webhook proxy endpoint
 * Receives callback data from VTEX app and forwards to VTEX callback URL
 *
 * POST /webhook/callback
 * Body: {
 *   callbackUrl: string,     // The VTEX callback URL to POST to
 *   paymentId: string,
 *   status: string,          // 'approved' or 'denied'
 *   authorizationId: string,
 *   tid: string,
 *   nsu?: string,            // Only for approved
 *   code: string,
 *   message: string
 * }
 */
app.post('/webhook/callback', async (req, res) => {
  const startTime = Date.now();

  try {
    const { callbackUrl, ...callbackData } = req.body;

    console.log('=====================================');
    console.log('[Webhook Proxy] Received callback request');
    console.log('[Webhook Proxy] Callback URL:', callbackUrl);
    console.log('[Webhook Proxy] Payment ID:', callbackData.paymentId);
    console.log('[Webhook Proxy] Status:', callbackData.status);
    console.log('[Webhook Proxy] Data:', JSON.stringify(callbackData, null, 2));
    console.log('=====================================');

    // Validate required fields
    if (!callbackUrl) {
      return res.status(400).json({
        error: 'Missing callbackUrl',
        received: req.body
      });
    }

    if (!callbackData.paymentId) {
      return res.status(400).json({
        error: 'Missing paymentId',
        received: req.body
      });
    }

    // Forward the callback to VTEX
    console.log(`[Webhook Proxy] Forwarding callback to VTEX...`);

    const response = await axios.post(callbackUrl, callbackData, {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'VTEX-Webhook-Proxy/1.0.0'
      },
      timeout: 30000 // 30 seconds timeout
    });

    const duration = Date.now() - startTime;

    console.log(`[Webhook Proxy] ✅ SUCCESS - Callback forwarded in ${duration}ms`);
    console.log(`[Webhook Proxy] VTEX Response Status:`, response.status);
    console.log(`[Webhook Proxy] VTEX Response Data:`, JSON.stringify(response.data, null, 2));
    console.log('=====================================');

    // Return success to VTEX app
    res.json({
      success: true,
      message: 'Callback forwarded successfully',
      vtexStatus: response.status,
      vtexData: response.data,
      duration: `${duration}ms`
    });

  } catch (error) {
    const duration = Date.now() - startTime;

    console.error('=====================================');
    console.error('[Webhook Proxy] ❌ ERROR - Callback failed');
    console.error('[Webhook Proxy] Error:', error.message);

    if (error.response) {
      console.error('[Webhook Proxy] VTEX Response Status:', error.response.status);
      console.error('[Webhook Proxy] VTEX Response Data:', JSON.stringify(error.response.data, null, 2));
    }

    console.error('[Webhook Proxy] Duration:', `${duration}ms`);
    console.error('=====================================');

    // Return error details to VTEX app
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message,
      vtexStatus: error.response?.status,
      vtexError: error.response?.data,
      duration: `${duration}ms`
    });
  }
});

/**
 * Batch callback endpoint for multiple payments
 * Useful if you need to send multiple callbacks at once
 */
app.post('/webhook/batch', async (req, res) => {
  const { callbacks } = req.body;

  if (!Array.isArray(callbacks)) {
    return res.status(400).json({ error: 'callbacks must be an array' });
  }

  console.log(`[Webhook Proxy] Processing ${callbacks.length} batch callbacks`);

  const results = await Promise.allSettled(
    callbacks.map(({ callbackUrl, ...data }) =>
      axios.post(callbackUrl, data, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000
      })
    )
  );

  const successful = results.filter(r => r.status === 'fulfilled').length;
  const failed = results.length - successful;

  console.log(`[Webhook Proxy] Batch complete: ${successful} successful, ${failed} failed`);

  res.json({
    total: callbacks.length,
    successful,
    failed,
    results: results.map((r, i) => ({
      index: i,
      status: r.status,
      ...(r.status === 'fulfilled' ? { data: r.value.data } : { error: r.reason.message })
    }))
  });
});

// Start server
app.listen(PORT, () => {
  console.log('=====================================');
  console.log('🚀 VTEX Webhook Proxy Server Started');
  console.log('=====================================');
  console.log(`📡 Server running on port ${PORT}`);
  console.log(`🔗 Webhook endpoint: http://localhost:${PORT}/webhook/callback`);
  console.log(`💚 Health check: http://localhost:${PORT}/health`);
  console.log('=====================================');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  process.exit(0);
});
