import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import { act } from 'react-dom/test-utils';
import App, { isValidEmail, isValidPhone, Modal } from './App';
import { STORAGE_KEY, loadContacts, saveContacts } from './contactsStorage';

function fakeStorage(initial) {
  const store = { ...initial };
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => { store[key] = String(value); },
    removeItem: (key) => { delete store[key]; },
  };
}

// The contact list persists in localStorage, so a test that adds or
// removes a contact would leak into every later render in this file.
// Clear the storage before each test so all suites start from the
// demo contacts.
beforeEach(() => {
  window.localStorage.clear();
});

describe('isValidPhone', () => {
  test('accepts digit-only phone numbers', () => {
    expect(isValidPhone('9988776655')).toBe(true);
  });

  test('accepts digits with common separators and spaces', () => {
    expect(isValidPhone('+91 99887 76655')).toBe(true);
    expect(isValidPhone('(555) 123-4567')).toBe(true);
    expect(isValidPhone('555-1234')).toBe(true);
  });

  test('treats an empty value as valid (field is optional)', () => {
    expect(isValidPhone('')).toBe(true);
    expect(isValidPhone('   ')).toBe(true);
  });

  test('rejects values containing letters', () => {
    expect(isValidPhone('abc123')).toBe(false);
  });

  test('rejects separator-only input', () => {
    expect(isValidPhone('---')).toBe(false);
    expect(isValidPhone('+ ()')).toBe(false);
  });
});

describe('isValidEmail', () => {
  test('accepts a regular email address', () => {
    expect(isValidEmail('jdoe@redhat.com')).toBe(true);
    expect(isValidEmail('name.surname+tag@example.co.uk')).toBe(true);
  });

  test('treats an empty value as valid (field is optional)', () => {
    expect(isValidEmail('')).toBe(true);
    expect(isValidEmail('   ')).toBe(true);
  });

  test('rejects an address without a dot in the domain', () => {
    expect(isValidEmail('foo@bar')).toBe(false);
  });

  test('rejects an address without an @ or with an empty part', () => {
    expect(isValidEmail('foobar')).toBe(false);
    expect(isValidEmail('foo@')).toBe(false);
    expect(isValidEmail('@bar.com')).toBe(false);
  });

  test('rejects an address containing whitespace', () => {
    expect(isValidEmail('foo bar@example.com')).toBe(false);
    expect(isValidEmail('foo@ bar')).toBe(false);
  });

  test('rejects a domain with consecutive or trailing dots', () => {
    expect(isValidEmail('a@b..com')).toBe(false);
    expect(isValidEmail('a@b.com.')).toBe(false);
  });
});

describe('phone input validation', () => {
  test('shows an inline error for an invalid phone value and keeps the value', () => {
    const { getByLabelText, getByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: 'abc123' } });

    expect(phoneInput.value).toBe('abc123');
    expect(phoneInput).toHaveAttribute('aria-invalid', 'true');
    expect(getByText(/phone number can only contain/i)).toBeInTheDocument();
  });

  test('associates the inline error with the phone input as polite feedback', () => {
    const { getByLabelText, getByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: 'abc123' } });

    expect(phoneInput).toHaveAttribute('aria-errormessage', 'phone-error');
    const error = getByText(/phone number can only contain/i);
    expect(error).toHaveAttribute('id', 'phone-error');
    expect(error).toHaveAttribute('role', 'status');
  });

  test('clears the inline error once the value is fixed', () => {
    const { getByLabelText, queryByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: 'abc123' } });
    expect(queryByText(/phone number can only contain/i)).toBeInTheDocument();

    fireEvent.change(phoneInput, { target: { value: '9988776655' } });
    expect(queryByText(/phone number can only contain/i)).not.toBeInTheDocument();
    expect(phoneInput).toHaveAttribute('aria-invalid', 'false');
  });

  test('accepts a formatted phone number without showing an error', () => {
    const { getByLabelText, queryByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: '+91 99887 76655' } });

    expect(queryByText(/phone number can only contain/i)).not.toBeInTheDocument();
  });
});

describe('email input validation', () => {
  test('shows an inline error for an invalid email value and keeps the value', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'foo@bar' } });

    expect(emailInput.value).toBe('foo@bar');
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(getByText(/enter a valid email address/i)).toBeInTheDocument();
  });

  test('associates the inline error with the email input as polite feedback', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'foo@bar' } });

    expect(emailInput).toHaveAttribute('aria-errormessage', 'email-error');
    const error = getByText(/enter a valid email address/i);
    expect(error).toHaveAttribute('id', 'email-error');
    expect(error).toHaveAttribute('role', 'status');
  });

  test('clears the inline error once the value is fixed', () => {
    const { getByLabelText, queryByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'foo@bar' } });
    expect(queryByText(/enter a valid email address/i)).toBeInTheDocument();

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    expect(queryByText(/enter a valid email address/i)).not.toBeInTheDocument();
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');
  });

  test('accepts a valid email address without showing an error', () => {
    const { getByLabelText, queryByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });

    expect(queryByText(/enter a valid email address/i)).not.toBeInTheDocument();
  });

  test('clearing the email field shows no error (field is optional)', () => {
    const { getByLabelText, queryByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'foo@bar' } });
    expect(queryByText(/enter a valid email address/i)).toBeInTheDocument();

    fireEvent.change(emailInput, { target: { value: '' } });

    expect(emailInput.value).toBe('');
    expect(queryByText(/enter a valid email address/i)).not.toBeInTheDocument();
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');
  });
});

describe('contact card interaction with the phone input', () => {
  test('clicking a contact card does not clobber the phone value being edited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: '+91 99887 76655' } });
    fireEvent.click(getByText('A'));

    expect(phoneInput.value).toBe('+91 99887 76655');
    expect(phoneInput).toHaveAttribute('aria-invalid', 'false');
  });

  test('clicking a contact card keeps an invalid phone value and its error', () => {
    const { getByLabelText, getByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: 'abc123' } });
    fireEvent.click(getByText('B'));

    expect(phoneInput.value).toBe('abc123');
    expect(phoneInput).toHaveAttribute('aria-invalid', 'true');
    expect(getByText(/phone number can only contain/i)).toBeInTheDocument();
  });

  test('applies the card phone again on the next card click after an edit', () => {
    const { getByLabelText, getByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: '555-1234' } });
    fireEvent.click(getByText('A'));
    expect(phoneInput.value).toBe('555-1234');

    fireEvent.click(getByText('B'));
    expect(phoneInput.value).toBe('9988776655');
  });

  test('protects a second in-progress edit after a card click reset the latch', () => {
    const { getByLabelText, getByText } = render(<App />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: '555-1234' } });
    fireEvent.click(getByText('A'));
    expect(phoneInput.value).toBe('555-1234');

    fireEvent.change(phoneInput, { target: { value: '555-9876' } });
    fireEvent.click(getByText('B'));

    expect(phoneInput.value).toBe('555-9876');
  });
});

describe('contact card interaction with the email input', () => {
  test('clicking a contact card applies the valid email while the field is unedited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.click(getByText('A'));

    expect(emailInput.value).toBe('denair@redhat.com');
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');
  });

  test('clicking a contact card does not clobber the email value being edited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.click(getByText('A'));

    expect(emailInput.value).toBe('test@example.com');
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');
  });

  test('clicking a contact card keeps an invalid email value and its error', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'foo@bar' } });
    fireEvent.click(getByText('B'));

    expect(emailInput.value).toBe('foo@bar');
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(getByText(/enter a valid email address/i)).toBeInTheDocument();
  });

  test('applies the card email again on the next card click after an edit', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'custom@example.org' } });
    fireEvent.click(getByText('A'));
    expect(emailInput.value).toBe('custom@example.org');

    fireEvent.click(getByText('B'));
    expect(emailInput.value).toBe('denair@redhat.com');
  });

  test('protects a second in-progress edit after a card click reset the latch', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'custom@example.org' } });
    fireEvent.click(getByText('A'));
    expect(emailInput.value).toBe('custom@example.org');

    fireEvent.change(emailInput, { target: { value: 'other@example.org' } });
    fireEvent.click(getByText('B'));

    expect(emailInput.value).toBe('other@example.org');
  });

  test('keeps an invalid edited email on the first click, then applies the card email on the next', () => {
    const { getByLabelText, getByText, queryByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'foo@bar' } });
    fireEvent.click(getByText('A'));
    expect(emailInput.value).toBe('foo@bar');
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(getByText(/enter a valid email address/i)).toBeInTheDocument();

    fireEvent.click(getByText('B'));

    expect(emailInput.value).toBe('denair@redhat.com');
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');
    expect(queryByText(/enter a valid email address/i)).not.toBeInTheDocument();
  });
});

describe('modal dialog labeling', () => {
  test('names the modal dialog via the contact-name heading', () => {
    const { getByRole } = render(<App />);
    // The modal markup is aria-hidden until Bootstrap shows it, so the
    // role queries must include hidden elements.
    const dialog = getByRole('dialog', { hidden: true });
    const heading = getByRole('heading', { level: 1, hidden: true });

    expect(heading).toHaveAttribute('id', 'contact-modal-title');
    expect(dialog).toHaveAttribute('aria-labelledby', 'contact-modal-title');
  });
});

describe('contact card interaction with the email input', () => {
  test('clicking a contact card applies the valid email while the field is unedited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.click(getByText('A'));

    expect(emailInput.value).toBe('denair@redhat.com');
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');
  });

  test('clicking a contact card does not clobber the email value being edited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.click(getByText('A'));

    expect(emailInput.value).toBe('test@example.com');
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');
  });

  test('clicking a contact card keeps an invalid email value and its error', () => {
    const { getByLabelText, getByText } = render(<App />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'foo@bar' } });
    fireEvent.click(getByText('B'));

    expect(emailInput.value).toBe('foo@bar');
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(getByText(/enter a valid email address/i)).toBeInTheDocument();
  });
});

describe('remove confirmation', () => {
  test('clicking Remove asks for confirmation instead of deleting the contact', () => {
    const { getByText, getByRole } = render(<App />);

    fireEvent.click(getByText('A'));
    fireEvent.click(getByText('Remove'));

    expect(getByRole('alertdialog')).toBeInTheDocument();
    expect(getByText(/remove deepesh nair from your contacts\?/i)).toBeInTheDocument();
    expect(getByText('A')).toBeInTheDocument();
    // The detail dialog is exposed to assistive technology (no static
    // aria-hidden), labelled by the contact name heading, and open.
    expect(getByRole('dialog')).toBeInTheDocument();
    expect(getByRole('dialog')).toHaveClass('show');
  });

  test('canceling the confirmation keeps the contact and the detail modal open', () => {
    const { getByText, getByRole, queryByRole } = render(<App />);

    fireEvent.click(getByText('B'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Cancel' }));

    expect(queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(getByText('B')).toBeInTheDocument();
    expect(getByRole('dialog')).toHaveClass('show');
  });

  test('confirming the removal deletes only the selected contact', () => {
    const { getByText, getByRole, queryByText } = render(<App />);

    fireEvent.click(getByText('C'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    expect(queryByText('C')).not.toBeInTheDocument();
    expect(getByText('D')).toBeInTheDocument();
  });

  test('a removal can be started again after being canceled', () => {
    const { getByText, getByRole } = render(<App />);

    fireEvent.click(getByText('D'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Cancel' }));
    fireEvent.click(getByText('Remove'));

    expect(getByRole('alertdialog')).toBeInTheDocument();
  });

  test('Remove is unavailable before any card is selected', () => {
    const { getByText, queryByRole } = render(<App />);

    // The detail modal is closed while no card is selected.
    expect(queryByRole('dialog')).not.toBeInTheDocument();

    const removeButton = getByText('Remove');
    expect(removeButton).toBeDisabled();

    fireEvent.click(removeButton);

    expect(queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('confirming a removal closes the detail modal and resets the detail view', () => {
    const { getByText, getByRole, queryByRole, queryByText } = render(<App />);

    fireEvent.click(getByText('E'));
    expect(getByRole('dialog')).toHaveClass('show');

    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    expect(queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(queryByText('E')).not.toBeInTheDocument();
    // The detail modal is closed after a confirmed removal, and the
    // detail view behind it is reset to the defaults.
    expect(queryByRole('dialog')).not.toBeInTheDocument();
    expect(getByText('John Doe')).toBeInTheDocument();
    expect(queryByText('Deepesh Nair')).not.toBeInTheDocument();

    const removeButton = getByText('Remove');
    expect(removeButton).toBeDisabled();
    fireEvent.click(removeButton);

    expect(queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('confirming a removal announces it via a status message', () => {
    const { getByText, getByRole } = render(<App />);

    fireEvent.click(getByText('F'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    expect(getByRole('status')).toHaveTextContent(
      'Deepesh Nair was removed from your contacts.'
    );
  });

  test('confirming a removal moves focus to the grid instead of the disabled Remove button', () => {
    const { getByText, getByRole, queryByRole } = render(<App />);

    fireEvent.click(getByText('H'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    // The detail modal is closed and its Remove button disabled after
    // a confirmed removal, so focus moves to the first remaining card.
    expect(queryByRole('dialog')).not.toBeInTheDocument();
    expect(getByText('Remove')).toBeDisabled();
    expect(getByText('A')).toHaveFocus();
  });

  test('the confirmation dialog moves focus in, traps Tab, and cancels on Escape', () => {
    const { getByText, getByRole, queryByRole } = render(<App />);

    fireEvent.click(getByText('G'));
    fireEvent.click(getByText('Remove'));

    const dialog = getByRole('alertdialog');
    const cancelButton = getByRole('button', { name: 'Cancel' });
    const confirmButton = getByRole('button', { name: 'Remove contact' });

    // Focus moves into the dialog when it opens.
    expect(cancelButton).toHaveFocus();

    // Tab cycles within the dialog instead of reaching the page behind it.
    confirmButton.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(cancelButton).toHaveFocus();

    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(confirmButton).toHaveFocus();

    // The focusable dialog container counts as the first tab stop, so
    // Shift+Tab from it wraps to the last button instead of escaping.
    dialog.focus();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(confirmButton).toHaveFocus();

    // Escape cancels and returns focus to the Remove button.
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(getByText('Remove')).toHaveFocus();
  });

  test('a canceled confirmation followed by another card removes only the new selection', () => {
    const { getByText, getByRole, queryByRole, queryByText } = render(<App />);

    fireEvent.click(getByText('A'));
    fireEvent.click(getByText('Remove'));
    expect(getByRole('alertdialog')).toBeInTheDocument();

    // Dismiss the confirmation through channels that work at
    // runtime: Escape cancels the confirmation dialog, then Escape
    // closes the detail modal, so the grid is reachable again.
    fireEvent.keyDown(getByRole('alertdialog'), { key: 'Escape' });
    expect(queryByRole('alertdialog')).not.toBeInTheDocument();
    fireEvent.keyDown(getByRole('dialog'), { key: 'Escape' });
    expect(queryByRole('dialog')).not.toBeInTheDocument();

    // The next removal applies to the newly selected contact only.
    fireEvent.click(getByText('B'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    expect(queryByText('B')).not.toBeInTheDocument();
    expect(getByText('A')).toBeInTheDocument();
  });

  test('activating another card dismisses an open confirmation (no Bootstrap CSS)', () => {
    const { getByText, getByRole, queryByRole, queryByText } = render(<App />);

    fireEvent.click(getByText('A'));
    fireEvent.click(getByText('Remove'));
    expect(getByRole('alertdialog')).toBeInTheDocument();

    // The backdrop that normally blocks grid clicks comes from
    // Bootstrap's CSS; when it fails to load, clicks reach the cards
    // again. handleCardClick still guards that environment: the card
    // click dismisses the pending confirmation, so it can never
    // retarget to a contact the user did not ask to remove.
    fireEvent.click(getByText('B'));
    expect(queryByRole('alertdialog')).not.toBeInTheDocument();

    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    expect(queryByText('B')).not.toBeInTheDocument();
    expect(getByText('A')).toBeInTheDocument();
  });

  test('clicking a card after a confirmed removal applies the new contact details', () => {
    const { getByLabelText, getByText, getByRole } = render(<App />);

    fireEvent.click(getByText('E'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    // The removal reset the edited-field latches, so the phone and
    // email of the newly selected contact are applied again.
    fireEvent.click(getByText('D'));

    expect(getByRole('dialog')).toHaveClass('show');
    expect(getByLabelText(/email/i).value).toBe('denair@redhat.com');
    expect(getByLabelText(/phone/i).value).toBe('9988776655');
  });

  test('a custom address and birthday are reset after a confirmed removal', () => {
    const { getByLabelText, getByText, getByRole } = render(<App />);

    fireEvent.click(getByText('E'));
    const addressInput = getByLabelText(/address/i);
    const birthdayInput = getByLabelText(/birthday/i);

    fireEvent.change(addressInput, { target: { value: 'Custom 123' } });
    fireEvent.change(birthdayInput, { target: { value: '2001-02-03' } });
    expect(addressInput.value).toBe('Custom 123');

    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    // The inputs are controlled, so the reset to the defaults is
    // reflected in the displayed values.
    expect(addressInput.value).toBe('JDoe 1120');
    expect(birthdayInput.value).not.toBe('2001-02-03');
  });

  test('shows an empty state once every contact has been removed', () => {
    const { getByText, getByRole } = render(<App />);

    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].forEach((initial) => {
      fireEvent.click(getByText(initial));
      fireEvent.click(getByText('Remove'));
      fireEvent.click(getByRole('button', { name: 'Remove contact' }));
    });

    expect(getByText('No contacts yet')).toBeInTheDocument();
    // With no cards left, focus lands on the focusable empty state.
    expect(getByText('No contacts yet')).toHaveFocus();
  });
});

describe('contact card accessibility', () => {
  test('cards expose a unique accessible name per contact', () => {
    const { container } = render(<App />);

    const cards = container.querySelectorAll('.contact__card');
    expect(cards).toHaveLength(10);
    const initials = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    cards.forEach((card, index) => {
      // The name includes the distinguishing initial and a
      // positional suffix, so ten cards sharing one demo record
      // are still told apart (WCAG 4.1.2).
      expect(card).toHaveAttribute(
        'aria-label',
        `Deepesh Nair, contact ${initials[index]} (${index + 1} of 10)`
      );
    });
  });

  test('cards for contacts with the same name and label get distinct accessible names', () => {
    const { getByLabelText, getByText, getAllByTitle } = render(<App />);

    // Two adds of the same name produce two cards whose label is
    // the same initial; their accessible names must still differ.
    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Deepesh Nair' } });
    fireEvent.click(getByText('Add Contact'));
    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Deepesh Nair' } });
    fireEvent.click(getByText('Add Contact'));

    const names = getAllByTitle('Deepesh Nair').map(
      (card) => card.getAttribute('aria-label')
    );
    expect(names).toHaveLength(12);
    expect(new Set(names).size).toBe(12);
  });

  test('cards activate via Enter and Space like a native button', () => {
    const { getByText, getByRole, queryByRole } = render(<App />);

    const card = getByText('A');
    card.focus();
    fireEvent.keyDown(card, { key: 'Enter' });

    expect(getByRole('dialog')).toHaveClass('show');

    fireEvent.keyDown(getByRole('dialog'), { key: 'Escape' });
    expect(queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.keyDown(getByText('B'), { key: ' ' });

    // The modal opens and focus moves into it, onto the Close button.
    expect(getByRole('dialog')).toHaveClass('show');
    expect(getByRole('button', { name: 'Close' })).toHaveFocus();
  });
});

describe('detail modal interaction', () => {
  test('the detail modal can be closed without removing the contact', () => {
    const { getByText, getByRole, queryByRole } = render(<App />);

    fireEvent.click(getByText('A'));
    expect(getByRole('dialog')).toHaveClass('show');

    fireEvent.click(getByRole('button', { name: 'Close' }));

    expect(queryByRole('dialog')).not.toBeInTheDocument();
    expect(getByText('A')).toBeInTheDocument();
    // With the modal closed the selection is cleared, so Remove can
    // no longer be triggered.
    expect(getByText('Remove')).toBeDisabled();
  });

  test('opening the detail modal moves focus in and closing returns it to the card', () => {
    const { getByText, getByRole } = render(<App />);

    fireEvent.click(getByText('A'));

    // Focus moves into the dialog when it opens.
    expect(getByRole('button', { name: 'Close' })).toHaveFocus();

    fireEvent.click(getByRole('button', { name: 'Close' }));

    expect(getByText('A')).toHaveFocus();
  });

  test('Escape closes the detail modal and returns focus to the opening card', () => {
    const { getByText, getByRole, queryByRole } = render(<App />);

    fireEvent.click(getByText('B'));
    fireEvent.keyDown(getByRole('dialog'), { key: 'Escape' });

    expect(queryByRole('dialog')).not.toBeInTheDocument();
    expect(getByText('B')).toHaveFocus();
  });

  test('clicking the backdrop closes the detail modal', () => {
    const { getByText, queryByRole, container } = render(<App />);

    fireEvent.click(getByText('C'));

    fireEvent.click(container.querySelector('.modal-backdrop'));

    expect(queryByRole('dialog')).not.toBeInTheDocument();
    expect(getByText('C')).toBeInTheDocument();
  });

  test('the detail modal traps Tab while it is open', () => {
    const { getByText, getByRole, getByLabelText } = render(<App />);

    fireEvent.click(getByText('D'));
    const dialog = getByRole('dialog');
    const editButton = getByRole('button', { name: 'Edit' });
    // The notes input is the last focusable element in the modal.
    const notesInput = getByLabelText(/notes/i);

    // Tab from the last focusable element wraps to the first.
    notesInput.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(editButton).toHaveFocus();

    // Shift+Tab from the first focusable element wraps to the last.
    editButton.focus();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(notesInput).toHaveFocus();
  });
});

describe('contact search', () => {
  test('shows every contact while the search box is empty', () => {
    const { getByLabelText, getAllByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/search/i), { target: { value: '' } });

    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);
  });

  test('matches names case-insensitively as the query is typed', () => {
    const { getByLabelText, getAllByTitle } = render(<App />);
    const searchInput = getByLabelText(/search/i);

    // Lowercase, uppercase and exact-case queries all match the
    // capitalized contact name.
    fireEvent.change(searchInput, { target: { value: 'deepesh' } });
    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);

    fireEvent.change(searchInput, { target: { value: 'DEEPESH' } });
    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);

    fireEvent.change(searchInput, { target: { value: 'Deepesh' } });
    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);
  });

  test('hides contacts whose name does not contain the query', () => {
    saveContacts([
      { id: 'john', label: 'J', name: 'John Doe', email: 'jdoe@example.com',
        phone: '555-0100', address: '1 Main St', birthday: '2000-01-01' },
      { id: 'jane', label: 'J', name: 'Jane Roe', email: 'jane@example.com',
        phone: '555-0101', address: '2 Main St', birthday: '2000-01-02' },
    ]);

    const { getByLabelText, getByTitle, queryByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/search/i), { target: { value: 'john' } });

    expect(getByTitle('John Doe')).toBeInTheDocument();
    expect(queryByTitle('Jane Roe')).toBeNull();
  });

  test('shows a message when no contact matches the search', () => {
    const { getByLabelText, getByText, queryAllByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/search/i), { target: { value: 'zzz' } });

    const message = getByText('No contacts match your search');
    expect(message).toBeInTheDocument();
    // The empty result set is announced politely, so a screen-reader
    // user typing in the search box learns the query matched nothing
    // (WCAG 4.1.3 Status Messages).
    expect(message).toHaveAttribute('role', 'status');
    expect(queryAllByTitle('Deepesh Nair')).toHaveLength(0);
  });

  test('a whitespace-only query is treated as an empty search', () => {
    const { getByLabelText, getAllByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/search/i), { target: { value: '   ' } });

    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);
  });

  test('card accessible names count only the cards visible under the filter', () => {
    saveContacts([
      { id: 'john', label: 'J', name: 'John Doe', email: 'jdoe@example.com',
        phone: '555-0100', address: '1 Main St', birthday: '2000-01-01' },
      { id: 'jane', label: 'J', name: 'Jane Roe', email: 'jane@example.com',
        phone: '555-0101', address: '2 Main St', birthday: '2000-01-02' },
    ]);

    const { getByLabelText, getByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/search/i), { target: { value: 'john' } });

    // The positional suffix counts the filtered set, not the stored
    // list, so the single visible card is "(1 of 1)" (WCAG 4.1.2).
    expect(getByTitle('John Doe')).toHaveAttribute(
      'aria-label',
      'John Doe, contact J (1 of 1)'
    );
  });

  test('clearing the search restores the full grid', () => {
    const { getByLabelText, getAllByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/search/i), { target: { value: 'zzz' } });
    fireEvent.change(getByLabelText(/search/i), { target: { value: '' } });

    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);
  });

  test('a contact added as John Doe is found by searching for john', () => {
    const { getByLabelText, getByText, getByTitle, queryAllByTitle } =
      render(<App />);

    fireEvent.change(getByLabelText(/name/i), { target: { value: 'John Doe' } });
    fireEvent.click(getByText('Add Contact'));

    fireEvent.change(getByLabelText(/search/i), { target: { value: 'john' } });

    // The lowercase query finds the added contact (the issue's
    // repro) while the non-matching demo cards are hidden.
    expect(getByTitle('John Doe')).toBeInTheDocument();
    expect(queryAllByTitle('Deepesh Nair')).toHaveLength(0);
  });

  test('removing a contact while a search is active keeps the filter applied', () => {
    const { getByLabelText, getByText, getByRole, container } = render(<App />);

    fireEvent.change(getByLabelText(/search/i), { target: { value: 'deepesh' } });
    fireEvent.click(getByText('A'));
    fireEvent.click(getByText('Remove'));
    fireEvent.click(getByRole('button', { name: 'Remove contact' }));

    // The removal persists and the grid still shows only the
    // contacts matching the active search.
    expect(container.querySelectorAll('.contact__card')).toHaveLength(9);
  });

  test('adding a contact while a search is active clears the filter', () => {
    const { getByLabelText, getByText, getByTitle, getAllByTitle } =
      render(<App />);

    // A query matching none of the existing contacts is active when
    // the new contact is added.
    fireEvent.change(getByLabelText(/search/i), { target: { value: 'zzz' } });

    fireEvent.change(getByLabelText(/name/i), { target: { value: 'John Doe' } });
    fireEvent.click(getByText('Add Contact'));

    // The add clears the search instead of leaving the new card
    // hidden behind the stale filter: the search box is empty and
    // every contact, including the new one, is visible.
    expect(getByLabelText(/search/i)).toHaveValue('');
    expect(getByTitle('John Doe')).toBeInTheDocument();
    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);
  });

  test('a search with no matches does not hide the empty grid message', () => {
    saveContacts([]);
    const { getByText, queryByLabelText } = render(<App />);

    expect(getByText('No contacts yet')).toBeInTheDocument();
    // With no contacts to filter there is no search box either.
    expect(queryByLabelText(/search/i)).toBeNull();
  });
});

describe('contacts storage helpers', () => {
  test('loadContacts reports an empty first run when nothing has been persisted', () => {
    expect(loadContacts(fakeStorage())).toEqual({ contacts: null, loadFailed: false });
  });

  test('saveContacts and loadContacts round-trip a contact list', () => {
    const storage = fakeStorage();
    const contacts = [
      { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com' },
    ];

    saveContacts(contacts, storage);

    expect(storage.getItem(STORAGE_KEY)).toBe(JSON.stringify(contacts));
    // The load backfills the notes and favorite defaults on entries
    // persisted without them (see the migration tests below).
    expect(loadContacts(storage)).toEqual({
      contacts: [
        { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com',
          favorite: false, notes: '' },
      ],
      loadFailed: false,
    });
  });

  test('loadContacts reports a failed read for unreadable or non-list data', () => {
    expect(loadContacts(fakeStorage({ [STORAGE_KEY]: 'not json' })))
      .toEqual({ contacts: null, loadFailed: true });
    expect(loadContacts(fakeStorage({ [STORAGE_KEY]: '{"a":1}' })))
      .toEqual({ contacts: null, loadFailed: true });
  });

  test('loadContacts reports a failed read for a list with non-object entries', () => {
    expect(loadContacts(fakeStorage({ [STORAGE_KEY]: '[null]' })))
      .toEqual({ contacts: null, loadFailed: true });
    expect(loadContacts(fakeStorage({ [STORAGE_KEY]: '[1, "x", []]' })))
      .toEqual({ contacts: null, loadFailed: true });
  });

  test('loadContacts reports a failed read for entries missing required fields', () => {
    // Entries without the id, name and label the grid and the
    // removal targeting depend on are corrupt data: restoring them
    // would render nameless cards and let a confirmed removal
    // delete every id-less entry at once.
    expect(loadContacts(fakeStorage({ [STORAGE_KEY]: '[{}]' })))
      .toEqual({ contacts: null, loadFailed: true });
    expect(loadContacts(fakeStorage({ [STORAGE_KEY]: '[{"id":1,"label":"A"}]' })))
      .toEqual({ contacts: null, loadFailed: true });
    expect(loadContacts(fakeStorage({ [STORAGE_KEY]: '[{"id":1,"name":"Jane"}]' })))
      .toEqual({ contacts: null, loadFailed: true });
  });

  test('loadContacts fails soft when the storage read throws', () => {
    const storage = {
      getItem: () => { throw new Error('read failed'); },
      setItem: () => {},
      removeItem: () => {},
    };

    expect(loadContacts(storage)).toEqual({ contacts: null, loadFailed: true });
  });

  test('loadContacts fails soft when window.localStorage cannot be accessed', () => {
    // Browsers that block site data throw on the localStorage getter
    // itself; resolving the default storage must never escape the
    // fail-soft handling.
    const getter = jest.spyOn(window, 'localStorage', 'get')
      .mockImplementation(() => { throw new Error('SecurityError'); });
    try {
      expect(loadContacts()).toEqual({ contacts: null, loadFailed: true });
    } finally {
      getter.mockRestore();
    }
  });

  test('saveContacts reports a successful write', () => {
    expect(saveContacts([], fakeStorage())).toBe(true);
  });

  test('saveContacts keeps going when the storage write fails', () => {
    const storage = {
      getItem: () => null,
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: () => {},
    };

    expect(() => saveContacts([], storage)).not.toThrow();
    expect(saveContacts([], storage)).toBe(false);
  });

  test('saveContacts fails soft when window.localStorage cannot be accessed', () => {
    const getter = jest.spyOn(window, 'localStorage', 'get')
      .mockImplementation(() => { throw new Error('SecurityError'); });
    try {
      expect(() => saveContacts([])).not.toThrow();
      expect(saveContacts([])).toBe(false);
    } finally {
      getter.mockRestore();
    }
  });
});

describe('contact list persistence', () => {
  test('shows the demo contacts when nothing has been persisted', () => {
    const { getByText, getAllByTitle } = render(<App />);

    expect(getByText('A')).toBeInTheDocument();
    expect(getByText('J')).toBeInTheDocument();
    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);
  });

  test('restores the contact list from localStorage instead of the demo list', () => {
    saveContacts([
      { id: 'zed', label: 'Z', name: 'Zed Zane', email: 'zed@example.com',
        phone: '555-0100', address: '1 Main St', birthday: '2000-01-01' },
    ]);

    const { getByText, getByTitle, queryByTitle } = render(<App />);

    expect(getByText('Z')).toBeInTheDocument();
    expect(getByTitle('Zed Zane')).toBeInTheDocument();
    expect(queryByTitle('Deepesh Nair')).toBeNull();
  });

  test('clicking Add Contact appends the current contact and persists it', () => {
    const { getByLabelText, getByText, getByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
    fireEvent.change(getByLabelText(/email/i), { target: { value: 'jane@example.com' } });
    fireEvent.click(getByText('Add Contact'));

    expect(getByTitle('Jane Roe')).toBeInTheDocument();
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(11);
    expect(stored[10]).toMatchObject({
      name: 'Jane Roe',
      email: 'jane@example.com',
      phone: '9988776655',
    });
  });

  test('Add Contact clears the selection so Remove cannot target the stale card', () => {
    const { getByLabelText, getByText, getByRole } = render(<App />);

    // Open a card, then add a different contact: the form resets to
    // the defaults, so the selection must not survive the add —
    // otherwise Remove would confirm against the default contact
    // while deleting the previously selected card.
    fireEvent.click(getByText('A'));
    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
    fireEvent.change(getByLabelText(/email/i), { target: { value: 'jane@example.com' } });
    fireEvent.click(getByText('Add Contact'));

    expect(getByRole('button', { name: 'Remove' })).toBeDisabled();

    // Selecting a card again re-arms the removal for that contact,
    // and the confirmation names the contact that will be removed.
    fireEvent.click(getByText('B'));
    fireEvent.click(getByRole('button', { name: 'Remove' }));
    expect(getByRole('alertdialog'))
      .toHaveTextContent(/Remove Deepesh Nair from your contacts\?/);
  });

  test('an added contact is still listed after remounting the app', () => {
    const first = render(<App />);
    fireEvent.change(first.getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
    fireEvent.click(first.getByText('Add Contact'));
    first.unmount();

    const second = render(<App />);
    const restored = second.getByTitle('Jane Roe');
    expect(restored).toBeInTheDocument();

    fireEvent.click(restored);
    expect(second.getByLabelText(/name/i).value).toBe('Jane Roe');
    expect(second.getByLabelText(/email/i).value).toBe('jdoe@redhat.com');
  });

  test('announces a failed read and falls back to the demo contacts', () => {
    window.localStorage.setItem(STORAGE_KEY, 'not json');

    const { getByText, getAllByTitle, getByRole } = render(<App />);

    expect(getByText('A')).toBeInTheDocument();
    expect(getByText('J')).toBeInTheDocument();
    expect(getAllByTitle('Deepesh Nair')).toHaveLength(10);
    expect(getByRole('status'))
      .toHaveTextContent(/saved contacts could not be read/i);
  });

  test('announces when a change could not be persisted', () => {
    // jsdom's localStorage methods cannot be spied on directly, so
    // spy on the property getter and hand out a storage whose
    // writes always fail.
    const realStorage = window.localStorage;
    const failingStorage = {
      getItem: (key) => realStorage.getItem(key),
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: (key) => realStorage.removeItem(key),
      clear: () => realStorage.clear(),
    };
    const getter = jest.spyOn(window, 'localStorage', 'get')
      .mockReturnValue(failingStorage);
    try {
      const { getByLabelText, getByText, getByTitle } = render(<App />);

      fireEvent.change(getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
      fireEvent.click(getByText('Add Contact'));

      // The contact is added for the current session, and the failed
      // write is announced instead of silently lost on refresh.
      expect(getByTitle('Jane Roe')).toBeInTheDocument();
      expect(getByText(/contacts could not be saved/i))
        .toHaveAttribute('role', 'status');
    } finally {
      getter.mockRestore();
    }
  });

  test('announces an added contact and resets the form', () => {
    const { getByLabelText, getByText, getByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
    fireEvent.change(getByLabelText(/email/i), { target: { value: 'jane@example.com' } });
    fireEvent.click(getByText('Add Contact'));

    expect(getByTitle('Jane Roe')).toBeInTheDocument();
    expect(getByText(/jane roe was added to your contacts/i))
      .toHaveAttribute('role', 'status');
    // The form resets to the defaults so the next entry starts clean.
    expect(getByLabelText(/name/i).value).toBe('John Doe');
  });

  test('two adds within the same millisecond produce distinct contact ids', () => {
    let modal;
    render(<Modal ref={ (instance) => { modal = instance; } } />);
    const now = jest.spyOn(Date, 'now').mockReturnValue(1700000000000);
    try {
      // A rapid double-click freezes the timestamp for both adds;
      // the generated ids must still never collide.
      act(() => { modal.handleAddContact(); });
      act(() => { modal.handleAddContact(); });

      const added = modal.state.contacts.filter(
        (contact) => typeof contact.id === 'string'
      );
      expect(added).toHaveLength(2);
      expect(new Set(added.map((contact) => contact.id)).size).toBe(2);

      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
      expect(new Set(stored.map((contact) => contact.id)).size)
        .toBe(stored.length);
    } finally {
      now.mockRestore();
    }
  });

  test('a confirmed removal is persisted and stays gone after remounting', () => {
    const first = render(<App />);

    fireEvent.click(first.getByText('A'));
    fireEvent.click(first.getByText('Remove'));
    fireEvent.click(first.getByRole('button', { name: 'Remove contact' }));

    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(9);
    expect(stored.map((contact) => contact.label)).not.toContain('A');

    first.unmount();
    const second = render(<App />);

    expect(second.queryByText('A')).toBeNull();
    expect(second.getByText('B')).toBeInTheDocument();
  });

  test('Add Contact refuses to persist an invalid email value', () => {
    const { getByLabelText, getByText, queryByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/email/i), { target: { value: 'foo@bar' } });
    fireEvent.click(getByText('Add Contact'));

    expect(queryByTitle('John Doe')).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  test('Add Contact refuses to persist an invalid phone value', () => {
    const { getByLabelText, getByText, queryByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/phone/i), { target: { value: 'abc123' } });
    fireEvent.click(getByText('Add Contact'));

    expect(queryByTitle('John Doe')).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  test('Add Contact refuses to persist an empty name', () => {
    const { getByLabelText, getByText, queryByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/name/i), { target: { value: '   ' } });
    fireEvent.click(getByText('Add Contact'));

    expect(queryByTitle('John Doe')).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    // The refusal is not silent: the name field is required and wired
    // to an inline error, like the email and phone fields.
    const nameInput = getByLabelText(/name/i);
    expect(nameInput).toHaveAttribute('required');
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAttribute('aria-errormessage', 'name-error');
    expect(getByText('Enter a name for the contact'))
      .toHaveAttribute('role', 'status');
  });

  test('an added contact is stored and announced with its name trimmed', () => {
    const { getByLabelText, getByText, getByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/name/i), { target: { value: '  Jane Roe  ' } });
    fireEvent.click(getByText('Add Contact'));

    expect(getByTitle('Jane Roe')).toBeInTheDocument();
    expect(getByText(/jane roe was added to your contacts/i))
      .toHaveAttribute('role', 'status');
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored[10].name).toBe('Jane Roe');
  });

  test('the emptied contact list stays empty after remounting the app', () => {
    // Seed a single contact so one confirmed removal empties the
    // list; the persisted empty list must not fall back to the demo
    // contacts on the next mount.
    saveContacts([
      { id: 'zed', label: 'Z', name: 'Zed Zane', email: 'zed@example.com',
        phone: '555-0100', address: '1 Main St', birthday: '2000-01-01' },
    ]);
    const first = render(<App />);

    fireEvent.click(first.getByText('Z'));
    fireEvent.click(first.getByText('Remove'));
    fireEvent.click(first.getByRole('button', { name: 'Remove contact' }));
    first.unmount();

    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))).toEqual([]);

    const second = render(<App />);
    expect(second.getByText('No contacts yet')).toBeInTheDocument();
    expect(second.queryByText('A')).toBeNull();
  });

  test('the empty state offers an Add Contact action that opens the modal', () => {
    saveContacts([]);
    const { getByText, getByRole, getAllByRole, getByLabelText, getByTitle } =
      render(<App />);

    expect(getByText('No contacts yet')).toBeInTheDocument();
    fireEvent.click(getByRole('button', { name: 'Add Contact' }));

    // The modal opens with the default form and focus moved into it,
    // so the empty grid is not a dead end for the primary task.
    expect(getByRole('button', { name: 'Close' })).toHaveFocus();

    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
    // Both the empty-state button and the modal-header action are
    // rendered while the list is empty; the header one submits the
    // form.
    fireEvent.click(getAllByRole('button', { name: 'Add Contact' })[1]);

    expect(getByTitle('Jane Roe')).toBeInTheDocument();
    expect(getByText(/jane roe was added to your contacts/i))
      .toHaveAttribute('role', 'status');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))).toHaveLength(1);
  });

  test('a successful save keeps the failed-read notice for the session', () => {
    window.localStorage.setItem(STORAGE_KEY, 'not json');
    const { getByLabelText, getByText, getByTitle } = render(<App />);

    expect(getByText(/saved contacts could not be read/i))
      .toHaveAttribute('role', 'status');

    // The write itself succeeds, but it does not undo the read
    // failure: the contacts stored before the failed read were
    // never restored, so the notice must survive the save.
    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
    fireEvent.click(getByText('Add Contact'));

    expect(getByTitle('Jane Roe')).toBeInTheDocument();
    expect(getByText(/jane roe was added/i)).toHaveAttribute('role', 'status');
    expect(getByText(/saved contacts could not be read/i))
      .toHaveAttribute('role', 'status');
  });

  test('a successful save clears an earlier save-failure notice', () => {
    // jsdom's localStorage methods cannot be spied on directly, so
    // spy on the property getter and hand out a storage whose
    // writes always fail.
    const realStorage = window.localStorage;
    const failingStorage = {
      getItem: (key) => realStorage.getItem(key),
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: (key) => realStorage.removeItem(key),
      clear: () => realStorage.clear(),
    };
    const getter = jest.spyOn(window, 'localStorage', 'get')
      .mockReturnValue(failingStorage);
    let view;
    try {
      view = render(<App />);
      fireEvent.change(view.getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
      fireEvent.click(view.getByText('Add Contact'));
      expect(view.getByText(/contacts could not be saved/i))
        .toHaveAttribute('role', 'status');
    } finally {
      getter.mockRestore();
    }

    // The next successful save resolves the save failure, so its
    // notice is cleared again.
    fireEvent.change(view.getByLabelText(/name/i), { target: { value: 'John Roe' } });
    fireEvent.click(view.getByText('Add Contact'));

    expect(view.getByTitle('John Roe')).toBeInTheDocument();
    expect(view.queryByText(/contacts could not be saved/i)).toBeNull();
  });

  test('card clicks load the values of a restored contact', () => {
    saveContacts([
      { id: 'zed', label: 'Z', name: 'Zed Zane', email: 'zed@example.com',
        phone: '+91 99887 76655', address: '1 Main St', birthday: '2000-01-01' },
    ]);

    const { getByText, getByLabelText } = render(<App />);

    fireEvent.click(getByText('Z'));

    expect(getByLabelText(/name/i).value).toBe('Zed Zane');
    expect(getByLabelText(/email/i).value).toBe('zed@example.com');
    expect(getByLabelText(/phone/i).value).toBe('+91 99887 76655');
  });
});

describe('contact card interaction with the name input', () => {
  test('clicking a contact card applies the card name while the field is unedited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const nameInput = getByLabelText(/name/i);
    expect(nameInput.value).toBe('John Doe');

    fireEvent.click(getByText('A'));

    expect(nameInput.value).toBe('Deepesh Nair');
  });

  test('clicking a contact card does not clobber the name value being edited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const nameInput = getByLabelText(/name/i);

    fireEvent.change(nameInput, { target: { value: 'Jane Roe' } });
    fireEvent.click(getByText('B'));

    expect(nameInput.value).toBe('Jane Roe');
  });

  test('applies the card name again on the next card click after an edit', () => {
    const { getByLabelText, getByText } = render(<App />);
    const nameInput = getByLabelText(/name/i);

    fireEvent.change(nameInput, { target: { value: 'Jane Roe' } });
    fireEvent.click(getByText('A'));
    expect(nameInput.value).toBe('Jane Roe');

    fireEvent.click(getByText('B'));

    expect(nameInput.value).toBe('Deepesh Nair');
  });
});

describe('contact card interaction with the address and birthday inputs', () => {
  test('clicking a contact card does not clobber the address value being edited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const addressInput = getByLabelText(/address/i);

    fireEvent.change(addressInput, { target: { value: 'Custom 123' } });
    fireEvent.click(getByText('A'));

    expect(addressInput.value).toBe('Custom 123');
  });

  test('clicking a contact card does not clobber the birthday value being edited', () => {
    const { getByLabelText, getByText } = render(<App />);
    const birthdayInput = getByLabelText(/birthday/i);

    fireEvent.change(birthdayInput, { target: { value: '2001-02-03' } });
    fireEvent.click(getByText('B'));

    expect(birthdayInput.value).toBe('2001-02-03');
  });
});

describe('handleClick phone gate', () => {
  test('refuses an invalid phone passed to handleClick and keeps the current value', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const phoneInput = getByLabelText(/phone/i);
    expect(phoneInput.value).toBe('9988776655');

    act(() => { modal.handleClick({ phone: 'abc123' }); });

    expect(phoneInput.value).toBe('9988776655');
  });

  test('applies a valid phone passed to handleClick while the field is unedited', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const phoneInput = getByLabelText(/phone/i);

    act(() => { modal.handleClick({ phone: '+91 555 0100' }); });

    expect(phoneInput.value).toBe('+91 555 0100');
  });

  test('never applies a passed phone once the user has edited the field', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: '555-1234' } });
    act(() => { modal.handleClick({ phone: '+91 555 0100' }); });

    expect(phoneInput.value).toBe('555-1234');
  });

  test('applies a different passed phone on the click after an edit-time refusal', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const phoneInput = getByLabelText(/phone/i);

    fireEvent.change(phoneInput, { target: { value: '555-1234' } });
    act(() => { modal.handleClick({ phone: '+91 555 0100' }); });
    expect(phoneInput.value).toBe('555-1234');

    act(() => { modal.handleClick({ phone: '+91 555 0199' }); });

    expect(phoneInput.value).toBe('+91 555 0199');
  });
});

describe('handleClick email gate', () => {
  test('refuses an invalid email passed to handleClick and keeps the current value', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const emailInput = getByLabelText(/email/i);
    expect(emailInput.value).toBe('jdoe@redhat.com');

    act(() => { modal.handleClick({ email: 'foo@bar' }); });

    expect(emailInput.value).toBe('jdoe@redhat.com');
  });

  test('applies a valid email passed to handleClick while the field is unedited', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const emailInput = getByLabelText(/email/i);

    act(() => { modal.handleClick({ email: 'denair@redhat.com' }); });

    expect(emailInput.value).toBe('denair@redhat.com');
  });

  test('never applies a passed email once the user has edited the field', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'custom@example.org' } });
    act(() => { modal.handleClick({ email: 'denair@redhat.com' }); });

    expect(emailInput.value).toBe('custom@example.org');
  });

  test('applies a different passed email on the click after an edit-time refusal', () => {
    let modal;
    const { getByLabelText } = render(<Modal ref={ (instance) => { modal = instance; } } />);
    const emailInput = getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'custom@example.org' } });
    act(() => { modal.handleClick({ email: 'denair@redhat.com' }); });
    expect(emailInput.value).toBe('custom@example.org');

    act(() => { modal.handleClick({ email: 'other@example.com' }); });

    expect(emailInput.value).toBe('other@example.com');
  });
});

describe('contact data migration', () => {
  test('loadContacts backfills favorite and notes on legacy entries', () => {
    const legacy = [
      { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com' },
      { id: 'b', label: 'B', name: 'John Doe', email: 'jdoe@example.com',
        favorite: true, notes: 'Met at KubeCon' },
    ];
    const storage = fakeStorage({ [STORAGE_KEY]: JSON.stringify(legacy) });

    const { contacts, loadFailed } = loadContacts(storage);

    expect(loadFailed).toBe(false);
    // The legacy entry gains the defaults; values already present
    // are kept exactly as stored.
    expect(contacts[0]).toEqual({ ...legacy[0], favorite: false, notes: '' });
    expect(contacts[1]).toEqual(legacy[1]);
  });

  test('loadContacts normalizes corrupt favorite and notes values', () => {
    // Hand-corrupted persisted data (a null or non-string notes, a
    // non-boolean favorite) must not reach the UI unvalidated: it
    // is normalized to the defaults like any other malformed field.
    const stored = [
      { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com',
        favorite: null, notes: null },
      { id: 'b', label: 'B', name: 'John Doe', email: 'jdoe@example.com',
        favorite: 'yes', notes: 42 },
    ];
    const storage = fakeStorage({ [STORAGE_KEY]: JSON.stringify(stored) });

    const { contacts, loadFailed } = loadContacts(storage);

    expect(loadFailed).toBe(false);
    expect(contacts[0].favorite).toBe(false);
    expect(contacts[0].notes).toBe('');
    expect(contacts[1].favorite).toBe(false);
    expect(contacts[1].notes).toBe('');
  });

  test('a legacy list round-trips through saveContacts with the backfilled fields', () => {
    const storage = fakeStorage({ [STORAGE_KEY]: JSON.stringify([
      { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com' },
    ]) });

    const { contacts } = loadContacts(storage);
    saveContacts(contacts, storage);

    expect(loadContacts(storage)).toEqual({ contacts, loadFailed: false });
  });

  test('legacy contacts load in the app without errors', () => {
    // Old data (no favorite/notes fields) must load cleanly: the
    // cards render and the detail modal opens with the backfilled
    // notes default.
    saveContacts([
      { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com' },
    ]);

    const { getByTitle, getByLabelText, queryByRole } = render(<App />);

    fireEvent.click(getByTitle('Jane Roe'));

    expect(getByLabelText(/notes/i).value).toBe('');
    expect(queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('contact favorites', () => {
  function mixedContacts() {
    return [
      { id: 'a', label: 'A', name: 'Alpha One', email: 'a@example.com',
        phone: '555-0100', address: '', birthday: '' },
      { id: 'b', label: 'B', name: 'Bravo Two', email: 'b@example.com',
        phone: '555-0101', address: '', birthday: '', favorite: true },
      { id: 'c', label: 'C', name: 'Charlie Three', email: 'c@example.com',
        phone: '555-0102', address: '', birthday: '' },
    ];
  }

  function cardTitles(container) {
    return [...container.querySelectorAll('.contact__card')]
      .map((card) => card.title);
  }

  test('favorites lead the grid while the order within each group is kept', () => {
    saveContacts(mixedContacts());

    const { container } = render(<App />);

    // The favorite (Bravo) leads; the non-favorites keep their
    // stored relative order behind it.
    expect(cardTitles(container))
      .toEqual(['Bravo Two', 'Alpha One', 'Charlie Three']);
  });

  test('favorites lead the grid under an active search filter', () => {
    saveContacts([
      ...mixedContacts(),
      { id: 'd', label: 'D', name: 'Delta Four', email: 'd@example.com',
        phone: '555-0103', address: '', birthday: '', favorite: true },
    ]);
    const { getByLabelText, container } = render(<App />);

    // Every name contains an "a", so the filter only narrows by
    // ordering, not by membership.
    fireEvent.change(getByLabelText(/search/i), { target: { value: 'a' } });

    expect(cardTitles(container))
      .toEqual(['Bravo Two', 'Delta Four', 'Alpha One', 'Charlie Three']);
  });

  test('toggling a favorite under an active search filter reorders the filtered grid only', () => {
    saveContacts(mixedContacts());
    const { getByLabelText, getByRole, container } = render(<App />);

    // Every name contains an "a", so the filter narrows by
    // ordering only, not by membership.
    fireEvent.change(getByLabelText(/search/i), { target: { value: 'a' } });

    const star = getByRole('button',
      { name: /charlie three, contact c: add to favorites/i });
    fireEvent.click(star);

    expect(star).toHaveAttribute('aria-pressed', 'true');
    // The filtered grid reorders favorites-first: Charlie joins
    // Bravo ahead of the non-favorites, keeping the relative order
    // within each group.
    expect(cardTitles(container))
      .toEqual(['Bravo Two', 'Charlie Three', 'Alpha One']);
    // The persisted array keeps the stored (unsorted) order — only
    // the toggled contact's favorite flag changed, so removals,
    // persistence and the next filter keep operating on the stored
    // order.
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored.map((contact) => contact.name))
      .toEqual(['Alpha One', 'Bravo Two', 'Charlie Three']);
    expect(stored.map((contact) => contact.favorite))
      .toEqual([false, true, true]);
  });

  test('toggling the star favorites a contact, reorders the grid and persists', () => {
    saveContacts(mixedContacts());
    const { getByRole, container } = render(<App />);

    const star = getByRole('button',
      { name: /charlie three, contact c: add to favorites/i });
    expect(star).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(star);

    expect(star).toHaveAttribute('aria-pressed', 'true');
    // Charlie joins the favorites, keeping its relative order after
    // the already-favorite Bravo.
    expect(cardTitles(container))
      .toEqual(['Bravo Two', 'Charlie Three', 'Alpha One']);
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored.find((contact) => contact.id === 'c').favorite).toBe(true);
  });

  test('toggling the star off moves the contact back behind the favorites', () => {
    saveContacts(mixedContacts());
    const { getByRole, container } = render(<App />);

    fireEvent.click(
      getByRole('button', { name: /bravo two, contact b: remove from favorites/i })
    );

    expect(cardTitles(container))
      .toEqual(['Alpha One', 'Bravo Two', 'Charlie Three']);
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored.find((contact) => contact.id === 'b').favorite).toBe(false);
  });

  test('the star toggle does not open the detail modal or select the card', () => {
    saveContacts(mixedContacts());
    const { getByRole, queryByRole, getByText } = render(<App />);

    fireEvent.click(
      getByRole('button', { name: /alpha one, contact a: add to favorites/i })
    );

    expect(queryByRole('dialog')).not.toBeInTheDocument();
    expect(getByText('Remove')).toBeDisabled();
  });

  test('the star toggles via Enter and Space without opening the detail modal', () => {
    saveContacts(mixedContacts());
    const { getByRole, queryByRole } = render(<App />);

    const star = getByRole('button',
      { name: /charlie three, contact c: add to favorites/i });
    star.focus();

    // Enter toggles the favorite on: aria-pressed flips, the change
    // is persisted, and the detail modal stays closed — the card's
    // keydown activation must not hijack the star's keydown.
    fireEvent.keyDown(star, { key: 'Enter' });

    expect(star).toHaveAttribute('aria-pressed', 'true');
    expect(queryByRole('dialog')).not.toBeInTheDocument();
    let stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored.find((contact) => contact.id === 'c').favorite).toBe(true);

    // Space toggles the favorite back off, still without opening
    // the detail modal.
    fireEvent.keyDown(star, { key: ' ' });

    expect(star).toHaveAttribute('aria-pressed', 'false');
    expect(queryByRole('dialog')).not.toBeInTheDocument();
    stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored.find((contact) => contact.id === 'c').favorite).toBe(false);
  });

  test('a favorite survives remounting the app and still leads the grid', () => {
    saveContacts(mixedContacts());
    const first = render(<App />);

    fireEvent.click(
      first.getByRole('button', { name: /alpha one, contact a: add to favorites/i })
    );
    first.unmount();

    const second = render(<App />);

    expect(second
      .getByRole('button', { name: /alpha one, contact a: remove from favorites/i }))
      .toHaveAttribute('aria-pressed', 'true');
    // Alpha joined the favorites, so it leads alongside Bravo in the
    // stored order while the non-favorite stays behind.
    expect(cardTitles(second.container))
      .toEqual(['Alpha One', 'Bravo Two', 'Charlie Three']);
  });

  test('toggling the star announces the change via a status message', () => {
    saveContacts(mixedContacts());
    const { getByRole } = render(<App />);

    // Favoriting a non-favorite announces the direction the contact
    // moved in, so screen-reader users learn it leads the grid now.
    fireEvent.click(
      getByRole('button', { name: /charlie three, contact c: add to favorites/i })
    );
    expect(getByRole('status'))
      .toHaveTextContent('Charlie Three added to favorites.');

    // Un-favoriting announces the opposite direction.
    fireEvent.click(
      getByRole('button', { name: /bravo two, contact b: remove from favorites/i })
    );
    expect(getByRole('status'))
      .toHaveTextContent('Bravo Two removed from favorites.');
  });

  test('opening the detail modal clears the favorite toggle notice', () => {
    saveContacts(mixedContacts());
    const { getByRole, getByTitle, queryByRole, queryByText } = render(<App />);

    fireEvent.click(
      getByRole('button', { name: /charlie three, contact c: add to favorites/i })
    );
    expect(queryByText(/added to favorites\./i)).toBeInTheDocument();

    // Opening a card clears the notice so it cannot be confused
    // with the outcome of whatever happens inside the modal.
    fireEvent.click(getByTitle('Alpha One'));

    expect(queryByRole('dialog')).toBeInTheDocument();
    expect(queryByText(/added to favorites\./i)).not.toBeInTheDocument();
  });

  test('a failed favorite toggle write is announced', () => {
    // The contacts are seeded first, while the real storage is
    // still reachable; then jsdom's localStorage methods cannot be
    // spied on directly, so spy on the property getter and hand out
    // a storage whose writes always fail.
    saveContacts(mixedContacts());
    const realStorage = window.localStorage;
    const failingStorage = {
      getItem: (key) => realStorage.getItem(key),
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: (key) => realStorage.removeItem(key),
      clear: () => realStorage.clear(),
    };
    const getter = jest.spyOn(window, 'localStorage', 'get')
      .mockReturnValue(failingStorage);
    try {
      const { getByRole, getByText } = render(<App />);

      const star = getByRole('button',
        { name: /charlie three, contact c: add to favorites/i });
      fireEvent.click(star);

      // The toggle is applied for the current session, and the
      // failed write is announced instead of silently lost on
      // refresh.
      expect(star).toHaveAttribute('aria-pressed', 'true');
      expect(getByText(/charlie three added to favorites\./i))
        .toHaveAttribute('role', 'status');
      expect(getByText(/contacts could not be saved/i))
        .toHaveAttribute('role', 'status');
    } finally {
      getter.mockRestore();
    }
  });
});

describe('contact notes', () => {
  test('the detail modal shows the contact notes', () => {
    saveContacts([
      { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com',
        phone: '555-0100', address: '', birthday: '', notes: 'Met at KubeCon' },
    ]);

    const { getByTitle, getByLabelText } = render(<App />);

    fireEvent.click(getByTitle('Jane Roe'));

    expect(getByLabelText(/notes/i).value).toBe('Met at KubeCon');
  });

  test('typing notes captures them when the contact is added', () => {
    const { getByLabelText, getByText, getByTitle } = render(<App />);

    fireEvent.change(getByLabelText(/name/i), { target: { value: 'Jane Roe' } });
    fireEvent.change(getByLabelText(/notes/i),
      { target: { value: 'Works in support' } });
    fireEvent.click(getByText('Add Contact'));

    expect(getByTitle('Jane Roe')).toBeInTheDocument();
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored[10].notes).toBe('Works in support');
  });

  test('clicking a contact card does not clobber the notes being edited', () => {
    const { getByLabelText, getByText } = render(<App />);

    fireEvent.change(getByLabelText(/notes/i), { target: { value: 'Personal note' } });
    fireEvent.click(getByText('A'));

    expect(getByLabelText(/notes/i).value).toBe('Personal note');
  });

  test('applies the card notes again on the next card click after an edit', () => {
    saveContacts([
      { id: 'a', label: 'A', name: 'Jane Roe', email: 'jane@example.com',
        phone: '555-0100', address: '', birthday: '', notes: 'Met at KubeCon' },
      { id: 'b', label: 'B', name: 'John Doe', email: 'jdoe@example.com',
        phone: '555-0101', address: '', birthday: '', notes: 'Neighbor' },
    ]);
    const { getByTitle, getByLabelText } = render(<App />);

    fireEvent.click(getByTitle('Jane Roe'));
    expect(getByLabelText(/notes/i).value).toBe('Met at KubeCon');

    fireEvent.change(getByLabelText(/notes/i), { target: { value: 'Edited' } });
    fireEvent.click(getByTitle('John Doe'));

    // The edited value is protected on the click that follows the
    // edit, and the next card click applies its notes again.
    expect(getByLabelText(/notes/i).value).toBe('Edited');
    fireEvent.click(getByTitle('Jane Roe'));
    expect(getByLabelText(/notes/i).value).toBe('Met at KubeCon');
  });
});
