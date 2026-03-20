import { Contact } from "./Contact.js";

export class Letter {
	sender = new Contact();
	recipient = new Contact();
	date = new Date();
	subject = "";
	hasSignatureField = true;
	preSign = "";
	postSign = "";
}
