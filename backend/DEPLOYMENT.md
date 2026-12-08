# Backend deployment

The backend is a Node.js/Express service and must run on a server host such as
Render. Vercel serves the React frontend and proxies `/api/*` requests to the
backend URL configured in `vercel.json`.

The root `render.yaml` defines the backend service with `backend/` as its root.
Pushing the repository does not provision the Render service by itself. In the
Render dashboard, create a Blueprint from this repository and provide these
required environment values when prompted:

- `MONGODB_URI`
- `BREVO_API_KEY`
- `MAIL_FROM`
- `GOOGLE_CLIENT_ID`

The Blueprint generates `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, and
`OTP_SECRET`. `CLIENT_URL` is set to the current production Vercel domain.

`ML_SERVICE_URL`, `ML_API_KEY`, and `NLP_ML_SERVICE_URL` are optional for
server startup, but the prediction and NLP-backed features return service
errors until their corresponding external services are configured.

After the Render service is healthy, update the `/api/*` rewrite destination in
the root `vercel.json` to the new Render service URL, then redeploy the Vercel
project. Until that is done, Vercel continues proxying API requests to the
existing `societyselect.onrender.com` service.
