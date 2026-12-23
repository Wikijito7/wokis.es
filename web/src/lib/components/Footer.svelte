<script lang="ts">
	const year = new Date().getFullYear();
</script>

<footer>
	<div id="footercontent">
		<div id="copyright">
			<p id="footertitle"><i class="fas fa-code"></i> Wokis</p>
			<p>Wokis' website <i class="fas fa-code"></i> with <i class="fas fa-heart"></i> by Wokis.</p>
			<p>Copyright © 2020 - {year} Wokis</p>
			<p><a href="https://github.com/Wikijito7/wokis.es">I'm open source!</a></p>
		</div>
		<div>
			<p><b>Links</b></p>
			<ul>
				<li><a href="/">Home</a></li>
				<li><a href="/#about">About me</a></li>
				<li><a href="/projects">Projects</a></li>
				<li><a href="mailto:wokis@wokis.es">Contact me</a></li>
				<li><a href="https://twitter.com/WokisHere">Twitter</a></li>
				<li><a href="https://github.com/Wikijito7">Github</a></li>
			</ul>
		</div>
		<div>
			<p><b>Wokis' websites</b></p>
			<ul>
				<li><a href="https://wokis.es" aria-current="page"><b>Wokis</b></a></li>
				<li><a href="https://ecibot.wokis.es">ECIBot</a></li>
				<li><a href="https://finance.wokis.es">Project Finance</a></li>
				<li><a href="https://projectalpha.es">Project Alpha</a></li>
			</ul>
		</div>
	</div>
</footer>

<style>
	footer {
		background: #1b1f24;
		display: flex;
		width: 100%;
		flex-flow: column;
		justify-content: center;
		align-items: center;
		color: #fdfdfd;
		text-align: left;
		padding: 0;
		font-size: 1em;
		margin-top: auto;
		margin-bottom: 0;
	}

	#footercontent {
		width: 100%;
		max-width: 1360px;
		padding: 2em 0;
		display: flex;
		flex-flow: row wrap;
		justify-content: space-between;
		margin: 0 auto;
	}

	#footercontent div {
		padding: 1.5em;
	}

	#footertitle {
		font-weight: 800;
		font-size: 1.2em;
		margin-bottom: 0.5em;
	}

	#footertitle :global(.fa-code) {
		margin-right: 0.25rem;
	}

	p {
		font-size: 1em;
		margin: 0;
	}

	ul {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	li {
		margin: 0.25em 0;
	}

	#copyright {
		display: flex;
		flex-flow: column;
	}

	footer a {
		color: #01b05b;
		text-decoration: none;
	}

	footer a:hover {
		color: #fdfdfd;
		text-decoration: underline;
	}

	footer :global(.fa-code) {
		color: #40e0d0;
	}

	footer :global(.fa-heart) {
		color: #01b05b;
	}

	@media only screen and (max-width: 885px) {
		#footercontent {
			flex-flow: column;
		}
	}
</style>
