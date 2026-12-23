<script lang="ts">
	let listVisible = $state(false);

	function toggleList() {
		if (typeof window !== 'undefined' && window.innerWidth > 885) return;
		listVisible = !listVisible;
	}

	function closeList() {
		if (typeof window !== 'undefined' && window.innerWidth > 885) return;
		listVisible = false;
	}
</script>

<nav>
	<div class="nav-container">
		<p class="left">Wokis</p>
		<a
			id="lista"
			role="button"
			tabindex="0"
			aria-label="Toggle navigation menu"
			onclick={toggleList}
			onkeydown={(event) => {
				if (event.key === 'Enter' || event.key === ' ') {
					event.preventDefault();
					toggleList();
				}
			}}
		><i class="fas fa-list-ul" id="icon"></i></a>
	</div>
	<ul>
		<li class="navlist {listVisible ? 'visible' : 'invisible'}">
			<a href="/" onclick={closeList}>Home</a>
		</li>
		<li class="navlist {listVisible ? 'visible' : 'invisible'}">
			<a href="/#about" onclick={closeList}>About me</a>
		</li>
		<li class="navlist {listVisible ? 'visible' : 'invisible'}">
			<a href="/projects.html" onclick={closeList}>Projects</a>
		</li>
		<li class="navlist {listVisible ? 'visible' : 'invisible'}" id="twitter">
			<a href="https://twitter.com/WokisHere" target="_blank" onclick={closeList}><i class="fab fa-twitter"></i> Twitter</a>
		</li>
		<li class="navlist {listVisible ? 'visible' : 'invisible'}">
			<a href="https://github.com/Wikijito7" target="_blank" onclick={closeList}><i class="fab fa-github"></i> Github</a>
		</li>
		<li class="navlist contact-invisible {listVisible ? 'visible' : 'invisible'}">
			<a href="mailto:wokis@wokis.es" onclick={closeList}>Contact me</a>
		</li>
	</ul>
	<div class="navlist contactme {listVisible ? 'visible' : 'invisible'}">
		<a class="right" href="mailto:wokis@wokis.es">Contact me</a>
	</div>
</nav>
<div class="navlist contact-invisible opacity {listVisible ? 'visible' : 'invisible'}"></div>
