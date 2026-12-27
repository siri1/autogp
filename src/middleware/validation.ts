import { NextResponse } from 'next/server';
import { ZodSchema, ZodError } from 'zod';

export async function validateRequestBody(
  request: Request,
  schema: ZodSchema
) {
  try {
    const body = await request.json();
    const validation = schema.safeParse(body);

    if (!validation.success) {
      const errors = validation.error.flatten();
      return {
        valid: false,
        response: NextResponse.json(
          {
            success: false,
            error: 'Validation failed',
            errors: {
              fieldErrors: errors.fieldErrors,
              formErrors: errors.formErrors,
            },
          },
          { status: 400 }
        ),
      };
    }

    return {
      valid: true,
      data: validation.data,
    };
  } catch (error) {
    return {
      valid: false,
      response: NextResponse.json(
        { success: false, error: 'Invalid JSON' },
        { status: 400 }
      ),
    };
  }
}
