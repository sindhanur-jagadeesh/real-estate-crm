import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { basicsSchema, pricingSchema, detailsSchema } from '../schemas/propertySchema.js';
import PropertyWizard from '../components/PropertyWizard.jsx';

describe('Property Wizard Validation & Draft Persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('rejects invalid wizard inputs via Zod schemas and accepts optional empty area', () => {
    expect(
      basicsSchema.safeParse({ title: 'Hi', description: '', type: 'Apartment', purpose: 'Sale' }).success
    ).toBe(false);
    expect(
      pricingSchema.safeParse({ price: 'abc', status: 'Available' }).success
    ).toBe(false);
    expect(
      detailsSchema.safeParse({ beds: '', baths: '', area: '', amenities: '' }).success
    ).toBe(true);
    expect(
      detailsSchema.safeParse({ beds: '2', baths: '2', area: 'bad', amenities: '' }).success
    ).toBe(false);
  });

  it('persists wizard drafts to localStorage and restores them with a resume banner on remount', () => {
    const firstRender = render(
      <MemoryRouter>
        <PropertyWizard />
      </MemoryRouter>
    );

    const titleInput = screen.getByPlaceholderText(/2BHK in HSR Layout/i);
    fireEvent.change(titleInput, { target: { value: 'Sea View Penthouse' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    expect(screen.getByText(/Price \(₹\)/i)).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem('property-wizard-draft'));
    expect(saved.data.title).toBe('Sea View Penthouse');
    expect(saved.step).toBe(1);

    firstRender.unmount();

    render(
      <MemoryRouter>
        <PropertyWizard />
      </MemoryRouter>
    );

    expect(screen.getByText(/Draft restored from/i)).toBeInTheDocument();
    expect(screen.getByText(/step 2 of 5/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Discard draft/i }));
    expect(localStorage.getItem('property-wizard-draft')).toBeNull();
    expect(screen.getByPlaceholderText(/2BHK in HSR Layout/i)).toHaveValue('');
  });
});
