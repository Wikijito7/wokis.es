<script lang="ts">
  let { error = '', onSubmit }: { error?: string; onSubmit: (password: string) => void } =
    $props();

  let password = $state('');
</script>

<form class="admin-card admin-form admin-login" onsubmit={(event) => { event.preventDefault(); onSubmit(password); }}>
  <h2>Sign in</h2>
  <label class="admin-label">
    Password
    <input
      id="admin-password"
      name="password"
      type="password"
      autocomplete="current-password"
      required
      bind:value={password}
    />
  </label>
  {#if error}
    <p class="admin-error">{error}</p>
  {/if}
  <button type="submit" class="admin-btn admin-btn--primary">
    <i class="fas fa-lock" aria-hidden="true"></i> Sign in
  </button>
</form>
