import { BadRequestException } from '@nestjs/common';
import { rejectNulls } from './reject-nulls.js';

describe('rejectNulls', () => {
  it('deja pasar los campos con valor o ausentes', () => {
    const input = { name: 'Pollo' };

    expect(rejectNulls(input)).toBe(input);
  });

  it('rechaza null en un campo que no lo admite', () => {
    expect(() => rejectNulls({ name: null })).toThrow(BadRequestException);
  });

  it('admite null en los campos permitidos', () => {
    const input = { description: null, name: 'Pollo' };

    expect(rejectNulls(input, ['description'])).toBe(input);
  });
});
