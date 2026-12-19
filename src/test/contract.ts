import Ajv2020 from "ajv/dist/2020";
import contract from "../../contract/openapi-v1.json";

const ajv = new Ajv2020({ strict: false, allErrors: true });
ajv.addSchema({ $id: "contract", components: contract.components });

/** Asserts `value` matches a component schema of the vendored OpenAPI contract. */
export function expectSchema(name: keyof typeof contract.components.schemas, value: unknown): void {
  const validate = ajv.getSchema(`contract#/components/schemas/${name}`);
  if (!validate) throw new Error(`no schema ${name}`);
  if (!validate(value)) throw new Error(`${name} invalid: ${ajv.errorsText(validate.errors)}`);
}
