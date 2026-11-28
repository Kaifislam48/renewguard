# Evaluate RenewGuard

**Application:** https://renewguard.periodic-ixia.workers.dev

**Claude MCP endpoint:** https://renewguard.periodic-ixia.workers.dev/mcp

Cloudflare confirmed the claim on November 28, 2026. The owner's dashboard showed the production Worker and its D1 binding. After the claim, the public health check, evaluator sign-in and retrieval of the previously reviewed contract and MCP import all passed. Open the application directly in a browser tab.

## Open the workspace

Request the browser access code and, for Claude testing, the separate connector key privately from the project owner. Paste the browser code into **Workspace sign-in** and select **Open workspace**. Sessions last 30 minutes. Use synthetic data throughout this shared evaluation.

In **Contracts**, search for **Synthetic**. Example Harbor Hosting illustrates a monthly USD agreement with a cancellation deadline, Example Linden Payroll an annual EUR renewal with advance notice, and Example Summit Research a quarterly GBP agreement with no automatic renewal. The overview keeps each currency separate.

## Import from Claude

1. In a Claude workspace with custom connector request headers, open **Customize → Connectors → Add custom connector**. An organization administrator may need to configure it.
2. Name it **RenewGuard Evaluation**. Enter the full HTTPS MCP endpoint above. Choose Streamable HTTP if prompted, select **No sign-in**, and add a required header named `x-api-key` with the privately supplied connector key.
3. Save and enable the connector in a conversation. Paste the following prompt. The endpoint format on another deployment is `https://renewguard.<account-subdomain>.workers.dev/mcp`.

> Use RenewGuard to create one synthetic agreement. Vendor: Example Cedar Analytics. Title: Synthetic analytics subscription. The contract costs USD 125.50 per month, renews March 1, 2028 and requires two calendar days of cancellation notice. Leave all other terms unknown. Use idempotency key cedar-evaluator-2028-01. Return the ID, application link, annualized commitment, review status and cancellation deadline. Retry with identical terms and the same key.

A fresh import should be pending human review and have source MCP. Expect USD 1,506.00 annualized and a February 28, 2028 cancellation deadline. The retry should return the original ID. If another evaluator already used this key, choose a fresh key once for your run and retain it for retries.

## Verify human editing and persistence

Open the returned application link or find the title in **Review inbox**. Compare the source terms, select **Edit contract**, set the owner and save. Select **Confirm review**. Reload the page and check the owner, reviewed status and activity history. Close the Claude conversation and reopen the contract in RenewGuard. In a new conversation, retrieve the original ID with the connector. A later change to the price or renewal date returns the record to pending review.

The hosted MCP protocol and browser workflows were verified independently. A genuine Claude connector acceptance test awaits the evaluator. Shared credentials provide access to the synthetic workspace. Deadlines update on access, amounts represent commitments or estimated exposure, and email reminders are deferred.
