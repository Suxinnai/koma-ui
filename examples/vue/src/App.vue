<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import type { TableSort } from '@koma-ui/core';
import {
  defaultName, defaultSubscribed, formSubmission, initialMembers, memberColumns,
  replacementMembers, type CheckedDetail, type ValueDetail,
} from '../../shared/model';

const name = ref(defaultName);
const subscribed = ref(defaultSubscribed);
const rows = shallowRef(initialMembers());
const columns = shallowRef(memberColumns());
const sort = shallowRef<TableSort | null>(null);
const mounted = ref(true);
const inputEvents = ref(0);
const checkboxEvents = ref(0);
const sortEvents = ref(0);
const resetEvents = ref(0);
const submission = ref('Submit the form to inspect FormData.');

function onNameInput(event: Event) {
  name.value = (event as CustomEvent<ValueDetail>).detail.value;
  inputEvents.value++;
}

function onSubscribedChange(event: Event) {
  subscribed.value = (event as CustomEvent<CheckedDetail>).detail.checked;
  checkboxEvents.value++;
}

function onSort(event: Event) {
  sort.value = (event as CustomEvent<TableSort>).detail;
  sortEvents.value++;
}

function replaceState() {
  name.value = 'Programmatic member';
  subscribed.value = true;
  rows.value = replacementMembers();
  columns.value = memberColumns(true);
  sort.value = null;
}

function submit(event: Event) {
  submission.value = formSubmission(event.currentTarget as HTMLFormElement);
}

function reset() {
  // The browser still invokes formResetCallback; reset emits no input/change.
  name.value = defaultName;
  subscribed.value = defaultSubscribed;
  resetEvents.value++;
}
</script>

<template>
  <main data-koma-motion="off">
    <header>
      <span class="eyebrow">Native Web Components · framework integration</span>
      <h1>Koma UI + Vue 3</h1>
      <p class="description">Vue compiles koma-* tags as custom elements. Explicit .prop bindings preserve arrays, nested objects and Node render functions; custom events expose their typed detail.</p>
    </header>

    <div class="toolbar">
      <button type="button" @click="replaceState">Replace state</button>
      <button type="button" @click="subscribed = !subscribed">Toggle subscription</button>
      <button type="button" data-testid="mount-toggle" @click="mounted = !mounted">
        {{ mounted ? 'Unmount controls' : 'Remount controls' }}
      </button>
    </div>

    <section class="panel" aria-label="Framework state">
      <h2>Framework state</h2>
      <dl class="status-grid">
        <div><dt>Display name</dt><dd data-testid="name-state">{{ name || '(empty)' }}</dd></div>
        <div><dt>Subscribed</dt><dd data-testid="checked-state">{{ String(subscribed) }}</dd></div>
        <div><dt>Input events</dt><dd data-testid="input-events">{{ inputEvents }}</dd></div>
        <div><dt>Checkbox change events</dt><dd data-testid="checkbox-events">{{ checkboxEvents }}</dd></div>
        <div><dt>Sort</dt><dd data-testid="sort-state">{{ sort ? sort.key + ':' + sort.direction : 'none' }}</dd></div>
        <div><dt>Sort events</dt><dd data-testid="sort-events">{{ sortEvents }}</dd></div>
        <div><dt>Reset events</dt><dd data-testid="reset-events">{{ resetEvents }}</dd></div>
        <div><dt>Controls</dt><dd data-testid="mount-state">{{ mounted ? 'mounted' : 'unmounted' }}</dd></div>
      </dl>
    </section>

    <section v-if="mounted" data-testid="controls">
      <form class="panel" @submit.prevent="submit" @reset="reset">
        <h2>Native form</h2>
        <input type="hidden" name="source" value="example" />
        <div class="form-fields">
          <koma-input name="displayName" label="Display name" placeholder="Ada Lovelace"
            :value.prop="name" @input="onNameInput" />
          <koma-checkbox name="subscribed" label="Subscribe to updates"
            :checked.prop="subscribed" @change="onSubscribedChange" />
        </div>
        <div class="actions">
          <button class="primary" type="submit">Read FormData</button>
          <button type="reset">Reset form</button>
        </div>
        <p class="note">Native reset restores attribute defaults, not the latest property values. This form uses empty / unchecked defaults and mirrors them into Vue state in the reset handler. The checkbox uses its native default value, <code>on</code>.</p>
      </form>

      <section class="panel" aria-label="Member table">
        <h2>Property-bound table</h2>
        <koma-table caption="Members" :rows.prop="rows" :columns.prop="columns"
          :sort.prop="sort" @sort="onSort" />
        <p class="note">Click Score to sort. Replace state changes the row array, nested profile objects, columns and renderer together.</p>
      </section>
    </section>

    <section class="panel" aria-label="Submitted form data">
      <h2>Submitted FormData</h2>
      <pre data-testid="submission">{{ submission }}</pre>
    </section>
  </main>
</template>
