import * as prompt from '@clack/prompts';
import type { Contact } from './Contact.js';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { dataDir } from './config.js';
import { getAppData, lsAppData, writeAppData } from './storage.js';

async function listContacts() {
  const entries = await lsAppData(["contacts"]);
  if (!entries || !entries.length || entries.length < 1) {
    return [];
  }

  return entries.filter(e => e.endsWith(".json"));
}

async function promptForContact(contactNames: string[], message = "Pick a contact") {
  const contact = await prompt.select({
    message,
    options: contactNames.map(c => ({ value: c, label: c.split(".")[0] || "?" }))
  });

  return prompt.isCancel(contact) ? undefined : contact;
}

async function getContact(label: string): Promise<Contact> {
  const relPath = ["contacts", `${label}.json`];
  const json = await getAppData(relPath);
  if (!json) {
    prompt.log.error("Error reading JSON");
    process.exit(1);
  }
  const contact: Contact = JSON.parse(json.toString());
  return contact;
}

async function saveContact(label: string, contact: Contact) {
  const relPath = ["contacts", `${label}.json`];
  if (existsSync(path.join(dataDir, ...relPath))) {
    const shouldOverwrite = await prompt.confirm({
      message: "A contact with the same label exists, overwrite?"
    });
    if (!shouldOverwrite) {
      const newLabel = await prompt.text({
        message: "Provide a new label",
        validate: (v) => {
          if (v == "" || v === label) return "Provide another label";
        }
      });
      if (prompt.isCancel(newLabel)) {
        prompt.log.warn("Cancel saving contact");
        return null;
      }
      relPath[1] = `${newLabel}.json`;
    }
  }
  return await writeAppData(relPath, JSON.stringify(contact, null, 2));
}

export async function promptForSender(): Promise<Contact> {
  let sender: Contact;
  const contactNames = await listContacts();
  if (contactNames.length > 0) {
    const contactName = await promptForContact(contactNames, "Pick an existing contact as the sender");
    if (contactName) {
      return await getContact(contactName);
    }
  }

  sender = await prompt.group({
    fullname: () => prompt.text({
      message: "Sender full name",
    }),
    org: () => prompt.text({
      message: "Sender organization/company",
    }),
    street: () => prompt.text({
      message: "Sender street (eg: 1 Rue de l'Exemple)",
    }),
    zip: () => prompt.text({
      message: "Sender ZIP code",
    }),
    city: () => prompt.text({
      message: "Sender city",
    }),
    country: () => prompt.text({
      message: "Sender country",
      initialValue: "France"
    }),
    email: () => prompt.text({
      message: "Sender email",
    }),
    phone: () => prompt.text({
      message: "Sender phone",
    }),
  },
    {
      onCancel: () => {
        prompt.cancel('Operation cancelled');
        process.exit(0);
      },
    });
  const shouldSaveSender = await prompt.confirm({ message: "Save this sender?" });
  if (shouldSaveSender) {
    const senderLabel = await prompt.text({
      message: "Save sender as",
      initialValue: sender.fullname.replaceAll(' ', '_')
    });
    if (prompt.isCancel(senderLabel)) {
      prompt.log.warn("Cancel saving sender");
    } else {
      try {
        await saveContact(senderLabel, sender);
      } catch (err) {
        prompt.log.error("Failed to save sender");
        if (err instanceof Error)
          prompt.log.error(`${err.message}`)
      }
    }
  }

  return sender;
}

export async function promptForRecipient(): Promise<Contact> {
  const recipient = await prompt.group({
    fullname: () => prompt.text({
      message: "Recipient full name",
    }),
    org: () => prompt.text({
      message: "Recipient organization/company",
    }),
    street: () => prompt.text({
      message: "Recipient street (eg: 1 Rue de l'Exemple)",
    }),
    zip: () => prompt.text({
      message: "Recipient ZIP code",
    }),
    city: () => prompt.text({
      message: "Recipient city",
    }),
    country: () => prompt.text({
      message: "Recipient country",
      initialValue: "France"
    }),
    email: () => prompt.text({
      message: "Recipient email",
    }),
    phone: () => prompt.text({
      message: "Recipient phone",
    }),
  },
    {
      onCancel: ({ results }) => {
        prompt.cancel('Operation cancelled.');
        process.exit(0);
      },
    });
  const shouldSaveRecipient = await prompt.confirm({ message: "Save this recipient?" });
  if (shouldSaveRecipient) {
    const recipientLabel = await prompt.text({
      message: "Save recipient as",
      initialValue: recipient.fullname.replaceAll(' ', '_')
    });
    if (prompt.isCancel(recipientLabel)) {
      prompt.log.warn("Cancel saving recipient");
    } else {
      try {
        await saveContact(recipientLabel, recipient);
      } catch (err) {
        prompt.log.error("Failed to save recipient");
        if (err instanceof Error)
          prompt.log.error(`${err.message}`)
      }
    }
  }

  return recipient;
}
