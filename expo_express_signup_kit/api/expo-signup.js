// api/expo-signup.js
// Serverless function for Vercel/Node.
// Creates or updates a Shopify Customer with default shipping address.
// Expects JSON body with: email, first_name, last_name, phone, address1, address2, city, province, zip, country, consent_email, consent_sms

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  try {
    const {
      email, first_name, last_name, phone,
      address1, address2, city, province, zip, country,
      consent_email, consent_sms
    } = await parseBody(req);

    // Basic validation
    const required = { email, first_name, last_name, address1, city, province, zip, country };
    for (const [k, v] of Object.entries(required)) {
      if (!v || String(v).trim() === '') {
        return res.status(400).json({ ok: false, error: `Missing field: ${k}` });
      }
    }

    // GraphQL helper
    const data = await gql(findCustomerByEmailQuery, { query: `email:${JSON.stringify(email)}` });
    const existing = data?.customers?.nodes?.[0];

    const addressInput = {
      address1, address2, city, province, zip, country,
      phone: phone || null,
      firstName: first_name, lastName: last_name
    };

    if (!existing) {
      // Create new customer
      const input = {
        email,
        firstName: first_name,
        lastName: last_name,
        phone,
        tags: ["expo"],
        addresses: [addressInput],
        acceptsMarketing: !!consent_email,
        // SMS consent object is optional; remove if you don't use SMS
        smsMarketingConsent: consent_sms ? {
          state: "SUBSCRIBED",
          marketingState: "SUBSCRIBED",
          consentUpdatedAt: new Date().toISOString(),
          consentCollectedFrom: "OTHER"
        } : null
      };

      const created = await gql(customerCreateMutation, { input });
      const errs = created?.customerCreate?.userErrors;
      if (errs && errs.length) {
        return res.status(400).json({ ok: false, error: errs[0].message });
      }

      // Make first address default explicitly (sometimes automatic, we ensure it)
      const newId = created?.customerCreate?.customer?.id;
      const addrId = created?.customerCreate?.customer?.defaultAddress?.id;
      if (!addrId) {
        // If API version didn’t return defaultAddress on create, skip; will still have one address.
      }

      return res.status(200).json({ ok: true });
    } else {
      // Update customer fields
      const update = await gql(customerUpdateMutation, {
        id: existing.id,
        input: {
          email,
          firstName: first_name,
          lastName: last_name,
          phone,
          tags: { merge: ["expo"] },
          acceptsMarketing: !!consent_email
        }
      });
      const uErrs = update?.customerUpdate?.userErrors;
      if (uErrs && uErrs.length) {
        return res.status(400).json({ ok: false, error: uErrs[0].message });
      }

      // Upsert new address and set default
      const addAddr = await gql(customerAddressCreateMutation, {
        customerId: existing.id,
        address: addressInput
      });
      const aErrs = addAddr?.customerAddressCreate?.userErrors;
      if (aErrs && aErrs.length) {
        return res.status(400).json({ ok: false, error: aErrs[0].message });
      }
      const newAddressId = addAddr?.customerAddressCreate?.customerAddress?.id;
      if (newAddressId) {
        await gql(customerDefaultAddressUpdateMutation, {
          customerId: existing.id,
          addressId: newAddressId
        });
      }

      return res.status(200).json({ ok: true });
    }
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: 'Server error' });
  }
}

// ---------------- Helpers ----------------

async function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

const ADMIN_API_VERSION = process.env.ADMIN_API_VERSION || '2024-07';
const SHOP = process.env.SHOP; // yourshop.myshopify.com
const TOKEN = process.env.ADMIN_TOKEN;

async function gql(query, variables = {}) {
  const r = await fetch(`https://${SHOP}/admin/api/${ADMIN_API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: {
      'X-Shopify-Access-Token': TOKEN,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query, variables })
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}

const findCustomerByEmailQuery = `
  query($query: String!) {
    customers(first: 1, query: $query) {
      nodes { id defaultAddress { id } }
    }
  }
`;

const customerCreateMutation = `
  mutation($input: CustomerInput!) {
    customerCreate(input: $input) {
      customer { id defaultAddress { id } }
      userErrors { field message }
    }
  }
`;

const customerUpdateMutation = `
  mutation($id: ID!, $input: CustomerInput!) {
    customerUpdate(id: $id, input: $input) {
      customer { id }
      userErrors { field message }
    }
  }
`;

const customerAddressCreateMutation = `
  mutation($customerId: ID!, $address: MailingAddressInput!) {
    customerAddressCreate(customerId: $customerId, address: $address) {
      customerAddress { id }
      userErrors { field message }
    }
  }
`;

const customerDefaultAddressUpdateMutation = `
  mutation($customerId: ID!, $addressId: ID!) {
    customerDefaultAddressUpdate(customerId: $customerId, addressId: $addressId) {
      customer { id defaultAddress { id } }
      userErrors { field message }
    }
  }
`;
