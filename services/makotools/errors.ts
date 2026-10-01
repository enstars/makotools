export class APIError extends Error {
	statusCode: number;

	constructor(message: string, statusCode: number, options = {}) {
		super(message, options);
		this.name = this.constructor.name;
		this.statusCode = statusCode;
	}

	toJSON() {
		return {
			name: this.name,
			message: this.message,
			statusCode: this.statusCode,
		};
	}
}
