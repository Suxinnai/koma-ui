import { useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import '@koma-ui/core';
import type {} from '@koma-ui/core/react';
import type { TableSort } from '@koma-ui/core';
import {
  defaultName, defaultSubscribed, formSubmission, initialMembers, memberColumns,
  replacementMembers, type CheckedDetail, type ValueDetail,
} from '../../shared/model';
import '../../shared/styles.css';

function App() {
  const [name, setName] = useState(defaultName);
  const [subscribed, setSubscribed] = useState(defaultSubscribed);
  const [rows, setRows] = useState(initialMembers);
  const [columns, setColumns] = useState(() => memberColumns());
  const [sort, setSort] = useState<TableSort | null>(null);
  const [mounted, setMounted] = useState(true);
  const [inputEvents, setInputEvents] = useState(0);
  const [checkboxEvents, setCheckboxEvents] = useState(0);
  const [sortEvents, setSortEvents] = useState(0);
  const [resetEvents, setResetEvents] = useState(0);
  const [submission, setSubmission] = useState('Submit the form to inspect FormData.');

  function onNameInput(event: CustomEvent<ValueDetail>) {
    setName(event.detail.value);
    setInputEvents(count => count + 1);
  }

  function onSubscribedChange(event: CustomEvent<CheckedDetail>) {
    setSubscribed(event.detail.checked);
    setCheckboxEvents(count => count + 1);
  }

  function onSort(event: CustomEvent<TableSort>) {
    setSort(event.detail);
    setSortEvents(count => count + 1);
  }

  function replaceState() {
    setName('Programmatic member');
    setSubscribed(true);
    setRows(replacementMembers());
    setColumns(memberColumns(true));
    setSort(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmission(formSubmission(event.currentTarget));
  }

  function reset() {
    // Do not preventDefault: the browser invokes each formResetCallback.
    // Native reset emits no input/change, so mirror the same defaults in React.
    setName(defaultName);
    setSubscribed(defaultSubscribed);
    setResetEvents(count => count + 1);
  }

  return (
    <main data-koma-motion="off">
      <header>
        <span className="eyebrow">Native Web Components · framework integration</span>
        <h1>Koma UI + React 19</h1>
        <p className="description">React 19 assigns custom-element properties and listens to native custom events. Arrays, nested objects and Node render functions remain JavaScript values.</p>
      </header>

      <div className="toolbar">
        <button type="button" onClick={replaceState}>Replace state</button>
        <button type="button" onClick={() => setSubscribed(value => !value)}>Toggle subscription</button>
        <button type="button" data-testid="mount-toggle" onClick={() => setMounted(value => !value)}>
          {mounted ? 'Unmount controls' : 'Remount controls'}
        </button>
      </div>

      <section className="panel" aria-label="Framework state">
        <h2>Framework state</h2>
        <dl className="status-grid">
          <div><dt>Display name</dt><dd data-testid="name-state">{name || '(empty)'}</dd></div>
          <div><dt>Subscribed</dt><dd data-testid="checked-state">{String(subscribed)}</dd></div>
          <div><dt>Input events</dt><dd data-testid="input-events">{inputEvents}</dd></div>
          <div><dt>Checkbox change events</dt><dd data-testid="checkbox-events">{checkboxEvents}</dd></div>
          <div><dt>Sort</dt><dd data-testid="sort-state">{sort ? sort.key + ':' + sort.direction : 'none'}</dd></div>
          <div><dt>Sort events</dt><dd data-testid="sort-events">{sortEvents}</dd></div>
          <div><dt>Reset events</dt><dd data-testid="reset-events">{resetEvents}</dd></div>
          <div><dt>Controls</dt><dd data-testid="mount-state">{mounted ? 'mounted' : 'unmounted'}</dd></div>
        </dl>
      </section>

      {mounted && <section data-testid="controls">
        <form className="panel" onSubmit={submit} onReset={reset}>
          <h2>Native form</h2>
          <input type="hidden" name="source" value="example" />
          <div className="form-fields">
            <koma-input name="displayName" label="Display name" placeholder="Ada Lovelace"
              value={name} oninput={onNameInput} />
            <koma-checkbox name="subscribed" label="Subscribe to updates"
              checked={subscribed} onchange={onSubscribedChange} />
          </div>
          <div className="actions">
            <button className="primary" type="submit">Read FormData</button>
            <button type="reset">Reset form</button>
          </div>
          <p className="note">Native reset restores attribute defaults, not the latest property values. This form uses empty / unchecked defaults and mirrors them into React state in the reset handler. The checkbox uses its native default value, <code>on</code>.</p>
        </form>

        <section className="panel" aria-label="Member table">
          <h2>Property-bound table</h2>
          <koma-table caption="Members" rows={rows} columns={columns} sort={sort} onsort={onSort} />
          <p className="note">Click Score to sort. Replace state changes the row array, nested profile objects, columns and renderer together.</p>
        </section>
      </section>}

      <section className="panel" aria-label="Submitted form data">
        <h2>Submitted FormData</h2>
        <pre data-testid="submission">{submission}</pre>
      </section>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing React root element.');
createRoot(root).render(<App />);
