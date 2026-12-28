// Marketplace Page

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Marketplace = class Marketplace extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'search';
		this.bar_width = 100;
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		
		if (!args) args = {};
		if (!args.sub && args.id) args.sub = 'view';
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_search(args) {
		// search marketplace
		var self = this;
		if (this.fields) return this.receive_fields({ fields: this.fields });
		
		// fetch field summaries
		this.loading();
		app.api.get( 'app/marketplace', { fields: 1 }, this.receive_fields.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_fields(resp) {
		// search marketplace
		var self = this;
		var args = this.args;
		this.fields = resp.fields;
		
		if (!args.offset) args.offset = 0;
		if (!args.limit) args.limit = 1000;
		
		app.setWindowTitle('marketplace');
		app.setHeaderTitle('marketplace');
		
		var html = '';
		html += '<div class="box" style="border:none;">';
		html += '<div class="box_content" style="padding:20px;">';
			
			// search box
			html += '<div class="search_box" role="search">';
				html += '<i class="mdi mdi-magnify" onClick="$(\'#fe_s_query\').focus()">&nbsp;</i>';
				html += this.getFormText({
					id: 'fe_s_query',
					maxlength: 128,
					value: args.query || ''
				});
			html += '</div>';
			
			// options
			html += '<div id="d_s_adv" class="form_grid" style="margin-bottom:25px">';
				
				// type
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_s_type',
						content: this.getFormMenuSingle({
							id: 'fe_s_type',
							options: [['', config.ui.menu_bits.any_type]].concat( this.fields.types.map( function(type) {
								var def = config.ui.data_types[type];
								if (def) return { id: type, title: self.getProductTypeTitle(type), icon: def.icon };
								else return type;
							} ), config.ui.menus.marketplace_plugin_types ),
							value: args.plugin_type ? `p_${args.plugin_type}` : (args.type || ''),
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// tags
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_s_tags',
						content: this.getFormMenuMulti({
							id: 'fe_s_tags',
							options: this.fields.tags.map( function(tag) {
								return { id: crammify(tag), title: tag, icon: 'tag-outline' };
							} ),
							values: args.tags ? args.tags.split(/\,\s*/) : [],
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// requirements
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_s_reqs',
						content: this.getFormMenuMulti({
							id: 'fe_s_reqs',
							options: this.fields.requires.map( function(req) {
								return { id: crammify(req), title: req, icon: 'floppy' };
							} ),
							values: args.requires ? args.requires.split(/\,\s*/) : [],
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// author
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_s_author',
						content: this.getFormMenuSingle({
							id: 'fe_s_author',
							options: [['', config.ui.menu_bits.any_author]].concat( this.fields.authors.map( function(author) {
								return { id: crammify(author), title: author, icon: 'account' };
							} ) ),
							value: args.author || '',
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// status
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_s_status',
						content: this.getFormMenuSingle({
							id: 'fe_s_status',
							value: args.status || '',
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
			html += '</div>'; // form_grid
		
		// buttons at bottom
		html += '<div class="box_buttons" style="padding:0">';
			html += '<div id="btn_search_opts" class="button phone_collapse" onClick="$P().toggleSearchOpts()"><i>&nbsp;</i><span>' + config.ui.buttons.options + '</span></div>';
			html += '<div id="btn_s_reset" class="button phone_collapse" style="display:none" onClick="$P().resetFilters()"><i class="mdi mdi-undo-variant">&nbsp;</i>' + config.ui.buttons.reset + '</div>';
			html += '<div class="button primary" onClick="$P().navSearch(true)"><i class="mdi mdi-magnify">&nbsp;</i>' + config.ui.buttons.search + '</div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box_content
		html += '</div>'; // box
		
		html += '<div id="d_search_results"><div class="loading_container"><div class="loading"></div></div></div>';
		
		this.div.html( html ).buttonize();
		this.addPageDescription();
		
		MultiSelect.init( this.div.find('#fe_s_tags, #fe_s_reqs') );
		SingleSelect.init( this.div.find('#fe_s_type, #fe_s_status, #fe_s_author') );
		this.setupSearchOpts();
		
		this.div.find('#fe_s_tags, #fe_s_type, #fe_s_reqs, #fe_s_status, #fe_s_author').on('change', function() {
			self.navSearch();
		});
		
		$('#fe_s_query').on('keydown', function(event) {
			// capture enter key
			if (event.keyCode == 13) {
				event.preventDefault();
				self.navSearch(true);
			}
		});
		
		setTimeout( function() { 
			// do this in another thread to ensure that Nav.loc is updated
			// not to mention user_nav
			self.doSearch();
		}, 1 );
	}
	
	resetFilters() {
		// reset all filters to default and re-search
		Nav.go( this.selfNav({}) );
	}
	
	getSearchArgs() {
		// get form values, return search args object
		var args = {};
		
		var query = this.div.find('#fe_s_query').val().trim();
		if (query.length) args.query = query;
		
		var tags = this.div.find('#fe_s_tags').val();
		if (tags.length) args.tags = tags.join(',');
		
		var reqs = this.div.find('#fe_s_reqs').val();
		if (reqs.length) args.requires = reqs.join(',');
		
		var status = this.div.find('#fe_s_status').val();
		if (status) args.status = status;
		
		var author = this.div.find('#fe_s_author').val();
		if (author) args.author = author;
		
		var type = this.div.find('#fe_s_type').val();
		if (type) {
			if (type.match(/^p_(\w+)$/)) {
				var plugin_type = RegExp.$1;
				args.type = 'plugin';
				args.plugin_type = plugin_type;
			}
			else args.type = type;
		}
		
		if (!num_keys(args)) return null;
		
		return args;
	}
	
	navSearch(force = false) {
		// convert form into query and redirect
		app.clearError();
		
		var args = this.getSearchArgs();
		if (!args) {
			// args = { query: '*' };
			Nav.go( this.selfNav({}) );
			return;
		}
		
		Nav.go( this.selfNav(args), force );
	}
	
	doSearch() {
		// actually perform the search
		var args = this.args;
		var sargs = this.getSearchArgs() || {};
		
		if (first_key(sargs)) this.div.find('#btn_s_reset').show();
		else this.div.find('#btn_s_reset').hide();
		
		// compose search query
		var sopts = {
			...sargs,
			offset: args.offset || 0,
			limit: args.limit || config.items_per_page,
			compact: 1
		};
		
		app.api.get( 'app/marketplace', sopts, this.receiveResults.bind(this) );
	}
	
	receiveResults(resp) {
		// receive search results
		var self = this;
		var $results = this.div.find('#d_search_results');
		var html = '';
		
		if (!this.active) return; // sanity
		
		this.lastSearchResp = resp;
		
		this.products = (resp.rows || []).map( function(product) {
			var installed = self.findInstalledProduct(product);
			var nice_status = self.getNiceInstalledStatus(product, installed);
			var modified = Math.floor( (new Date(product.modified + ' 00:00:00')).getTime() / 1000 );
			return {
				...product,
				status_sort: self.getNiceInstalledStatusText(product, installed),
				modified_sort: modified,
				nice_status: nice_status
			};
		} );
		
		var table_opts = {
			id: 't_marketplace',
			// Keep the responsive grid styles when the item name is translated.
			class: 'data_grid product_grid',
			sort_by: 'title',
			sort_dir: 1,
			filter: ''
		};
		
		html += '<div class="box">';
		
		html += '<div class="box_title">';
			html += this.getSearchArgs() ? config.ui.titles.search_results : config.ui.titles.all_products;
			html += '<div class="clear"></div>';
		html += '</div>';
		
		html += '<div class="box_content table">';
		
		html += this.getSortableTable( this.products, table_opts, function(product) {
			var logo_url = app.base_api_url + '/app/marketplace?id=' + encodeURIComponent(product.id) + '&logo=1&version=' + product.versions[0];
			
			var combo = `<div class="product_result lazy" data-product="${product.id}" onClick="$P().doViewProduct(this)" data-url="${logo_url}">`;
				combo += `<div class="product_title ellip">${product.title}</div>`;
				combo += `<div class="product_desc ellip">${ inline_marked(product.description) }</div>`;
			combo += `</div>`;
			
			return [
				combo,
				self.getNiceProductAuthor( product.author ),
				self.getNiceProductLicense( product.license ),
				self.getNiceProductType( product ),
				self.getNiceProductDate( product.modified ),
				product.nice_status
				// self.getNiceProductVersion( product.versions[0] )
			];
		}); // getSortableTable
		
		html += '</div>'; // box_content
		html += '</div>'; // box
		
		$results.html( html ).buttonize();
		
		this.cleanupBoxButtonFloater();
		this.lazyLoadImages();
	}
	
	lazyLoadImages() {
		// find all lazy images intersecting with the viewport, and trigger a load on them
		// (called via onScrollDelay)
		this.div.find('.lazy').filter(function() {
			var rect = this.getBoundingClientRect();
			var vw = window.innerWidth;
			var vh = window.innerHeight;
			return (
				rect.bottom >= 0 &&
				rect.right >= 0 &&
				rect.top <= vh &&
				rect.left <= vw
			);
		}).each( function() {
			var $this = $(this);
			$this.removeClass('lazy');
			$this.css('background-image', 'url(' + $this.data('url') + ')');
			Debug.trace('lazy', "Lazy-loading image: " + $this.data('url'));
		} );
	}
	
	getProductTypeTitle(type) {
		return config.ui.pages.Marketplace.product_type_titles[type] || toTitleCase(type);
	}
	
	getNiceProductType(product) {
		// Use the same plugin type icons as the search menu.
		var plugin_type = product.plugin_type && find_object(config.ui.menus.marketplace_plugin_types, { id: 'p_' + product.plugin_type });
		if (plugin_type) {
			var title = config.ui.pages.Marketplace.plugin_type_titles[product.plugin_type];
			return `<span class="nowrap"><i class="mdi mdi-${plugin_type.icon}"></i><span>${title}</span></span>`;
		}
		
		var def = config.ui.data_types[product.type];
		if (def) return `<i class="mdi mdi-${def.icon}">&nbsp;</i>` + this.getProductTypeTitle(product.type);
		return encode_entities(product.type);
	}
	
	getNiceProductAuthor(author) {
		return '<i class="mdi mdi-account">&nbsp;</i>' + author;
	}
	
	getNiceProductLicense(lic) {
		return '<i class="mdi mdi-license">&nbsp;</i>' + lic;
	}
	
	getNiceProductVersion(ver) {
		return '<i class="mdi mdi-tag-text-outline">&nbsp;</i>' + ver;
	}
	
	getNiceProductDate(date) {
		var epoch = Math.floor( (new Date(date + ' 00:00:00')).getTime() / 1000 );
		return this.getNiceDate(epoch);
	}
	
	getNiceProductReq(req) {
		return '<i class="mdi mdi-floppy">&nbsp;</i>' + req;
	}
	
	getNiceProductRequires(reqs) {
		return reqs.map( req => this.getNiceProductReq(req) ).join(', ') || config.ui.pages.Marketplace.no_requirements;
	}
	
	doViewProduct(elem) {
		// jump to product view page by index
		var id = $(elem).data('product');
		Nav.go( 'Marketplace?id=' + encodeURIComponent(id) );
	}
	
	// View Page
	
	gosub_view(args) {
		// view marketplace product
		this.loading();
		
		// look for inline page anchor
		if (args.id.match(/^(.+?)\/(.+?)\/(.+?)$/)) {
			args.id = RegExp.$1 + '/' + RegExp.$2;
			args.anchor = RegExp.$3;
		}
		
		app.api.get( 'app/marketplace', { id: args.id, readme: 1 }, this.receive_product.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_product(resp) {
		// display product landing page
		var self = this;
		var product = this.product = resp.item;
		var text = resp.text;
		var type_def = config.ui.data_types[ product.type ];
		var installed = this.installed = this.findInstalledProduct(product);
		var ui = config.ui.pages.Marketplace;
		var html = '';
		
		app.setWindowTitle( product.title );
		app.setHeaderNav([
			'marketplace',
			{ icon: (installed && installed.icon) ? installed.icon : type_def.icon, title: product.title }
		]);
		
		var type_args = { type: this.getProductTypeTitle(product.type) };
		var install_btn_text = installed ? config.ui.buttons.upgrade : substitute(config.ui.buttons.install_product, type_args);
		var install_tooltip = installed ? config.ui.tooltips.upgrade : substitute(config.ui.tooltips.install_product, type_args);
		var report_tooltip = substitute(config.ui.tooltips.report_product, type_args);
		var install_btn_icon = installed ? 'package-up' : 'package-down';
		var install_btn_class = 'default';
		var show_vault = false;
		var full_install_btn = false;
		var is_plugin = (product.type == 'plugin');
		var is_ext = (product.type == 'extension');
		
		if (installed) {
			if (installed.marketplace.version == product.versions[0]) install_btn_class = 'secondary';
			else full_install_btn = true;
			
			var env = installed.env || product.env || null;
			if (env && first_key(env) && is_plugin) show_vault = true;
		}
		
		// summary grid
		html += '<div class="box">';
			html += '<div class="box_title">';
				html += product.title;
				
				if (installed) {
					if (full_install_btn) {
						html += '<div class="button right ' + install_btn_class + '" title="' + encode_attrib_entities(install_tooltip) + '" onClick="$P().do_install_select_version()"><i class="mdi mdi-package-up">&nbsp;</i><span>' + install_btn_text + '</span></div>';
					}
					else {
						html += '<div class="button right icon ' + install_btn_class + '" title="' + encode_attrib_entities(install_tooltip) + '" onClick="$P().do_install_select_version()"><i class="mdi mdi-package-up"></i></div>';
					}
					
					if (is_plugin) html += '<div class="button right secondary icon" title="' + encode_attrib_entities(config.ui.tooltips.edit_plugin) + '" onClick="$P().do_edit()"><i class="mdi mdi-file-edit-outline"></i></div>';
					if (show_vault) html += '<div class="button right secondary icon" title="' + encode_attrib_entities(config.ui.tooltips.secret_vault) + '" onClick="$P().go_vault()"><i class="mdi mdi-shield-lock-outline"></i></div>';
				}
				else {
					html += '<div class="button ' + install_btn_class + ' right phone_collapse" title="' + encode_attrib_entities(install_tooltip) + '" onClick="$P().do_install_select_version()"><i class="mdi mdi-' + install_btn_icon + '">&nbsp;</i><span>' + install_btn_text + '</span></div>';
				}
				html += '<div class="button right danger icon" title="' + encode_attrib_entities(report_tooltip) + '" onClick="$P().doReport()"><i class="mdi mdi-alert-octagon-outline"></i></div>';
				html += '<div class="clear"></div>';
			html += '</div>'; // title
			
			html += '<div class="box_content table">';
				html += '<div class="summary_grid">';
					
					// author
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.author + '</div>';
						html += '<div class="info_value">' + this.getNiceProductAuthor(product.author) + '</div>';
					html += '</div>';
					
					// type
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.type + '</div>';
						html += '<div class="info_value">' + this.getNiceProductType(product) + '</div>';
					html += '</div>';
					
					// status (installed / not)
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.status + '</div>';
						html += '<div class="info_value">' + this.getNiceInstalledStatus(product, installed) + '</div>';
					html += '</div>';
					
					// installed version
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.version + '</div>';
						html += '<div class="info_value">' + (installed ? this.getNiceProductVersion(installed.marketplace.version) : config.ui.labels.not_available) + '</div>';
					html += '</div>';
					
					// license
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.license + '</div>';
						html += '<div class="info_value">' + this.getNiceProductLicense(product.license) + '</div>';
					html += '</div>';
					
					// requires
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.requirements + '</div>';
						html += '<div class="info_value">' + this.getNiceProductRequires(product.requires) + '</div>';
					html += '</div>';
					
					// created
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.created + '</div>';
						html += '<div class="info_value">' + this.getNiceProductDate(product.created) + '</div>';
					html += '</div>';
					
					// modified
					html += '<div>';
						html += '<div class="info_label">' + ui.product_labels.modified + '</div>';
						html += '<div class="info_value">' + this.getNiceProductDate(product.modified) + '</div>';
					html += '</div>';
					
				html += '</div>'; // summary grid
				
			html += '</div>'; // box content
		html += '</div>'; // box
		
		if (show_vault && app.isAdmin()) {
			var secret = app.secrets.find( function(secret) {
				return secret.plugins && secret.plugins.includes(installed.id);
			} );
			if (!secret) {
				html += '<div class="box message inline info" onClick="$P().go_vault()">';
					html += '<div class="message_inner" style="cursor:pointer">';
						html += `<div style="float:right"><i class="mdi mdi-play">&nbsp;</i>${config.ui.buttons.setup_vault}</div>`;
						html += '<i class="mdi mdi-shield-lock-outline">&nbsp;&nbsp;&nbsp;</i>';
						html += ui.setup_vault;
					html += '</div>';
				html += '</div>';
			}
		}
		
		// markdown
		html += '<div class="box">';
		
		html += '<div class="box_content">';
		html += '<div class="button secondary right mobile_hide tablet_hide" onClick="$P().doVisitRepo()"><i class="mdi mdi-open-in-new">&nbsp;</i>' + config.ui.buttons.visit_repo + '</div>';
		html += '<div class="markdown-body doc-body" style="margin-top:0px; margin-bottom:15px;">';
		
		html += marked.parse(text, config.ui.marked_config);
		
		html += '</div>'; // markdown-body
		html += '</div>'; // box_content
		
		if (installed) {
			// buttons at bottom
			html += '<div class="box_buttons">';
				html += `<div class="box_buttons_badge_left mobile_hide" style="color:var(--green)"><i class="mdi mdi-check-circle-outline"></i>${ui.status.installed}</div>`;
				if (is_ext) {
					html += `<div class="button secondary mobile_collapse" data-id="${installed.id}" onClick="$P().configureExtension(this)"><i class="mdi mdi-code-json">&nbsp;</i><span>${config.ui.buttons.configure}</span></div>`;
				}
				html += '<div class="button danger mobile_collapse" onClick="$P().do_delete_product()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>' + config.ui.buttons.uninstall + '</span></div>';
				if (is_plugin) {
					html += '<div class="button secondary mobile_collapse" onClick="$P().do_clone_plugin()"><i class="mdi mdi-content-copy">&nbsp;</i><span>' + config.ui.buttons.clone + '</span></div>';
					html += '<div class="button secondary mobile_collapse" onClick="$P().do_test_plugin()"><i class="mdi mdi-test-tube">&nbsp;</i><span>' + config.ui.buttons.test + '</span></div>';
					html += '<div class="button secondary mobile_collapse" onClick="$P().go_plugin_history()"><i class="mdi mdi-history">&nbsp;</i><span>' + config.ui.buttons.history + '</span></div>';
				}
			html += '</div>'; // box_buttons
		}
		
		html += '</div>'; // box
		
		this.div.html(html);
		
		// fix article links, etc.
		this.expandInlineImages();
		this.highlightCodeBlocks();
		this.fixMarketDocumentLinks();
		if (installed) this.setupBoxButtonFloater();
	}
	
	do_delete_product() {
		// jump over to plugins page and popup the delete dialog
		var installed = this.installed;
		var product = this.product;
		
		switch (product.type) {
			case 'plugin': Nav.go( 'Plugins?sub=edit&id=' + installed.id + '&delete=1' ); break;
			case 'extension': this.do_delete_extension(); break;
		}
	}
	
	do_delete_extension() {
		// show confirmation to delete extension and optionally restart
		var self = this;
		var product = this.product;
		var installed = this.installed;
		
		var title_args = { title: encode_entities(product.title) };
		var message = substitute(config.ui.pages.Marketplace.remove_extension, title_args);
		Dialog.confirmDanger( 'remove_extension', message, ['trash-can', config.ui.buttons.remove], function(result) {
			if (!result) return;
			Dialog.showProgress( 1.0, 'remove_extension' );
			
			app.api.post( 'app/delete_extension', { id: product.id, restart: true }, function(resp) {
				app.cacheBust = hires_time_now();
				Dialog.hideProgress();
				app.showMessage('success', substitute(config.ui.messages.marketplace_extension_removed, title_args));
			}); // api.post
		} ); // Dialog.confirmDanger
	}
	
	do_test_plugin() {
		// jump over to plugins page and popup the test dialog
		var installed = this.installed;
		Nav.go( 'Plugins?sub=edit&id=' + installed.id + '&test=1' );
	}
	
	go_plugin_history() {
		// nav to installed plugin history
		var installed = this.installed;
		Nav.go( '#Plugins?sub=history&id=' + installed.id );
	}
	
	go_vault() {
		// nav to vault or create new
		var self = this;
		var product = this.product;
		var installed = this.installed;
		
		var secret = app.secrets.find( function(secret) {
			return secret.plugins && secret.plugins.includes(installed.id);
		} );
		
		if (secret) Nav.go('Secrets?sub=edit&id=' + secret.id);
		else {
			// create new vault draft
			var env = installed.env || product.env;
			$P('Secrets').draft = {
				title: substitute(config.ui.titles.plugin_credentials, { title: installed.title }),
				fields: Object.keys(env).map( function(key) { return { name: key, value: '' + env[key] }; } ),
				names: Object.keys(env),
				plugins: [ installed.id ]
			};
			Nav.go('Secrets?sub=new');
		}
	}
	
	gosub(sub) {
		// scroll to sub-anchor
		if (!sub) {
			window.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
			return;
		}
		var id = 'h_' + sub;
		var $heading = this.div.find('div.markdown-body').find('#' + id);
		if ($heading.length) {
			$heading[0].scrollIntoView({ behavior: 'smooth', block: 'start' });
			this.args.anchor = sub;
		}
	}
	
	fixMarketDocumentLinks(elem) {
		// fix all local hash links to point back to remote repo
		var args = this.args;
		var anchor = args.anchor || '';
		var repo_base_url = this.product.repo_url || `https://github.com/${this.product.id}`;
		
		if (!elem) elem = this.div;
		else if (typeof(elem) == 'string') elem = $(elem);
		
		elem.find('div.markdown-body').find('h1, h2, h3, h4, h5, h6').each( function() {
			var $this = $(this);
			// create github-style slug
			var id = $this.text().trim().toLowerCase().replace(/[\s]+/g, '-').replace(/[^\p{L}\p{N}-]+/gu, '');
			$this.attr('id', 'h_' + id);
			if (anchor && (id == anchor)) this.scrollIntoView(true);
		});
		
		elem.find('div.markdown-body').find('a[href]').each( function() {
			var $this = $(this);
			var href = $this.attr('href');
			if (href.match(/^\#/)) {
				$this.attr({ 'href': '#' + Nav.loc + '/' + href.replace(/\#/, '') });
			}
			else if (href.match(/^[\w\-\.]+$/)) {
				$this.attr({ 'href': repo_base_url + '/blob/main/' + href });
			}
		} );
	}
	
	doVisitRepo() {
		// open new window to plugin's repo
		// future-proofing, default to github for v1
		var repo_base_url = this.product.repo_url || `https://github.com/${this.product.id}`;
		window.open( repo_base_url );
	}
	
	doReport() {
		// open a github issue for starting a report
		// future-proofing, default to github for v1
		var repo_base_url = this.product.repo_url || `https://github.com/${this.product.id}`;
		
		var report = config.ui.pages.Marketplace.report;
		var args = { title: this.product.title, id: this.product.id, url: repo_base_url };
		var url = "https://github.com/pixlcore/xyops-marketplace/issues/new" + compose_query_string({
			title: substitute(report.title, args),
			body: substitute(report.body, args)
		});
		
		window.open(url);
	}
	
	findInstalledProduct(product) {
		// do we already have the thing?
		var type_def = config.ui.data_types[ product.type ];
		if (!type_def) return null;
		
		var list = app[ type_def.list ];
		if (!list) return null;
		
		return list.find( function(item) {
			return !!(item.marketplace && (item.marketplace.id == product.id));
		} );
	}
	
	getNiceInstalledStatusText(product, installed) {
		// Text for sorting and display share the same status labels.
		var status = config.ui.pages.Marketplace.status;
		if (!installed) return status.not_installed;
		return (installed.marketplace.version == product.versions[0]) ? status.up_to_date : status.outdated;
	}
	
	getNiceInstalledStatus(product, installed) {
		// up to date, outdated, not installed
		var text = this.getNiceInstalledStatusText(product, installed);
		if (installed) {
			if (installed.marketplace.version == product.versions[0]) return '<span style="color:var(--green); font-weight:bold;"><i class="mdi mdi-check-circle-outline">&nbsp;</i>' + text + '</span>';
			else return '<span style="color:var(--red); font-weight:bold;"><i class="mdi mdi-alert-rhombus">&nbsp;</i>' + text + '</span>';
		}
		else return '<span style="color:var(--gray)"><i class="mdi mdi-cancel">&nbsp;</i>' + text + '</span>';
	}
	
	do_clone_plugin() {
		// clone thing for editing
		var product = this.product;
		var installed = this.installed;
		
		var type_def = config.ui.data_types[ product.type ];
		if (!type_def) {
			Debug.trace('warning', "Type def not found: " + product.type);
			return;
		}
		if (!$P(type_def.page)) {
			Debug.trace('warning', "Page not found: " + type_def.page);
			return;
		}
		
		var items = app[ type_def.list ];
		if (!items) {
			Debug.trace('warning', "Item list not found: " + type_def.list);
			return;
		}
		
		var item = find_object( items, { id: installed.id } );
		if (!item) return app.doError('marketplace_clone_not_found', { type: type_def.name, id: encode_entities(installed.id) });
		
		var clone = deep_copy_object(item);
		clone.title = substitute(config.ui.titles.copy_of, { title: clone.title });
		delete clone.id;
		delete clone.created;
		delete clone.modified;
		delete clone.revision;
		delete clone.username;
		delete clone.marketplace;
		delete clone.stock;
		
		$P(type_def.page).clone = clone;
		Nav.go( type_def.page + '?sub=new' );
	}
	
	do_edit() {
		// jump to editing thing
		var product = this.product;
		var installed = this.installed;
		var type_def = config.ui.data_types[ product.type ];
		if (!type_def) return null;
		
		Nav.go( type_def.page + '?id=' + installed.id );
	}
	
	getProductReleaseNotes(version, releases) {
		// Plugins without GitHub Releases get one simple placeholder, without
		// version headings, dividers or an incomplete-history notice.
		var ui = config.ui.pages.Marketplace;
		if (!releases.length) return ui.no_release_notes;
		
		// Use the catalog's newest-first order, as tags need not follow semver
		// and GitHub's release order may differ from the Marketplace listing.
		var versions = this.product.versions;
		var selected_idx = versions.indexOf(version);
		var current = this.installed && this.installed.marketplace.version;
		var current_idx = versions.indexOf(current);
		var tags = [version];
		var incomplete = !!this.installed && ((current_idx < 0) || (selected_idx < 0));
		var html = '';
		
		// Only upgrades get cumulative notes.  First installs, reinstalls and
		// downgrades show the selected release alone.  Exclude the installed tag.
		if ((selected_idx >= 0) && (current_idx > selected_idx)) {
			tags = versions.slice(selected_idx, current_idx);
		}
		
		tags.forEach( function(tag) {
			// Match exact tags, never GitHub's notion of the latest release.
			var release = find_object( releases, { tag_name: tag } );
			var heading = tag;
			if (release && release.name && (release.name != tag)) heading += ': ' + release.name;
			if (!release) incomplete = true;
			
			// Escape the heading and render each body separately, so third-party
			// Markdown cannot swallow the heading or content of another release.
			html += '<section class="mkt_release"><h3>' + encode_entities(heading) + '</h3>';
			html += '<div class="markdown-body">';
			html += (release && release.body && release.body.trim()) ? renderMarkdownText(release.body) : ui.no_release_notes;
			html += '</div></section>';
		} );
		
		// Missing tags may be outside GitHub's response window, or may never
		// have had a GitHub Release.  Don't imply that this history is complete.
		if (incomplete) {
			var url = 'https://github.com/' + this.product.id + '/releases';
			var notice = ((current_idx < 0) && this.installed) ? ui.release_installed_version_missing : ui.release_history_incomplete;
			var link = '<a href="' + escape_text_field_value(url) + '" target="_blank" rel="noopener">' + config.ui.links.view_release_history + '</a>';
			html = '<p>' + substitute(notice, { link }) + '</p>' + html;
		}
		
		return html;
	}
	
	do_install_select_version() {
		// install or upgrade thing
		var self = this;
		var html = '';
		var product = this.product;
		var installed = this.installed;
		var ui = config.ui.pages.Marketplace;
		
		var type_def = config.ui.data_types[ product.type ];
		if (!type_def) return null;
		
		var title = substitute(config.ui.titles[installed ? 'upgrade_product' : 'install_product'], { title: encode_entities(product.title) });
		var btn = installed ? ['package-up', config.ui.buttons.upgrade] : ['package-down', config.ui.buttons.install];
		
		html += '<div class="dialog_box_content maximize scroll">';
		
		// current
		html += this.getFormRow({
			id: 'd_mkt_current',
			content: (installed ? this.getNiceProductVersion(installed.marketplace.version) : '<i class="mdi mdi-cancel">&nbsp;</i>' + ui.status.not_installed)
		});
		
		// version select
		html += this.getFormRow({
			id: 'd_mkt_version',
			content: this.getFormMenuSingle({
				id: 'fe_mkt_version',
				options: [{ id: '', title: substitute(config.ui.menu_bits.latest_stable_version, { version: product.versions[0] }), icon: 'tag-text' }].concat( 
					product.versions.map( function(ver) { return { id: ver, title: ver, icon: 'tag-text-outline' }; } ) 
				),
				value: '',
				'data-shrinkwrap': 1
			})
		});
		
		// release notes
		html += this.getFormRow({
			id: 'd_mkt_notes',
			content: '<div id="d_mkt_rel_notes" class="markdown-body">...</div>'
		});
		
		html += '</div>';
		Dialog.confirm( title, html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var ver = $('#fe_mkt_version').val() || product.versions[0];
			
			Dialog.showProgress( 1.0, 'prepare_installation' );
			
			// fetch version data and switch to second dialog
			app.api.get( 'app/marketplace', { id: product.id, version: ver, data: 1 }, function(resp) {
				self.do_install_prep(resp);
			}); // api.post
		}); // confirm
		
		SingleSelect.init('#fe_mkt_version');
		Dialog.autoResize();
		
		var release_data = null;
		var change_release_version = function() {
			// Resolve Latest Stable to the catalog tag, then render the range.
			var rel = $('#fe_mkt_version').val() || product.versions[0];
			var html = self.getProductReleaseNotes(rel, release_data);
			
			// Shorten raw URLs within this repo, keeping descriptive link labels intact.
			var repo_url = 'https://github.com/' + product.id + '/';
			$('#d_mkt_rel_notes').html( html ).find('a[href]').attr('target', '_blank').each( function() {
				var $link = $(this);
				var text = $link.text();
				if ($link.attr('href').startsWith(repo_url) && text.startsWith(repo_url)) {
					$link.html( encode_entities(text.substring(repo_url.length)) + '<i style="padding-left:3px" class="mdi mdi-open-in-new"></i>' );
				}
			} );
			
			Dialog.autoResize();
		}; // change_release_version
		
		// load release list
		app.api.get( 'app/marketplace', { id: product.id, releases: 1 }, function(resp) {
			// grab full release data for notes
			release_data = resp.data;
			
			$('#fe_mkt_version').on('change', change_release_version);
			change_release_version();
		} ); // api.get
	}
	
	do_install_prep(resp) {
		// show install final confirmation
		// resp: { code, item, version, data }
		var self = this;
		var product = this.product;
		var installed = this.installed;
		var ui = config.ui.pages.Marketplace;
		var ver = resp.version;
		var json = resp.data;
		
		if (!json.version || (json.version !== '1.0') || !json.type || (json.type !== 'xypdf') || !json.items || !json.items[0]) {
			return app.doError('marketplace_unknown_format');
		}
		if (json.xyops && (get_int_version(json.xyops) > get_int_version(app.version))) {
			return app.doError('marketplace_unsupported_version', { version: encode_entities(json.xyops) });
		}
		
		// prompt user to confirm importing a single item
		var item = json.items[0];
		
		var opts = config.ui.data_types[ item.type ];
		if (!opts) return app.doError('marketplace_unknown_type', { type: encode_entities(item.type) });
		
		// security note: this check is only for client-side UX -- API access is checked on the server as well
		// but it's better to bail out here vs. get into a "partial success" situation.
		if (!app.hasPrivilege( 'create_' + opts.list )) return app.doError('marketplace_install_privilege', { type: opts.name });
		
		var all_objs = app[ opts.list ];
		
		// cleanup
		var obj = item.data;
		delete obj.created;
		delete obj.modified;
		delete obj.revision;
		delete obj.sort_order;
		
		// decorate
		obj.username = app.username;
		obj.marketplace = {
			id: product.id,
			version: ver
		};
		
		var pruned_new_obj = { ...obj };
		if (product.type == 'plugin') delete pruned_new_obj.script;
		
		var type_args = { type: this.getProductTypeTitle(product.type) };
		var product_args = { title: encode_entities(product.title), version: encode_entities(ver) };
		var title = substitute(config.ui.titles.confirm_product_installation, type_args);
		var do_replace = false;
		
		var md = '';
		md += substitute(config.ui.intros.install_marketplace_product, product_args) + "\n";
		
		var old_obj = find_object(all_objs, { id: obj.id });
		if (old_obj) {
			do_replace = true;
			md += "\n> [!WARNING]\n> " + substitute(ui.install.replace_warning, { type: opts.name }) + "\n";
			
			if (product.type == 'plugin') {
				var deps = this.get_plugin_dependants(old_obj);
				if (deps) {
					md += "\n" + ui.install.dependants_intro + "\n";
					md += this.get_plugin_deps_markdown(deps);
					md += "\n" + ui.install.dependants_warning + "\n";
				}
			}
			
			var pruned_old_obj = { ...old_obj, username: app.username, marketplace: obj.marketplace };
			delete pruned_old_obj.created;
			delete pruned_old_obj.modified;
			delete pruned_old_obj.revision;
			delete pruned_old_obj.sort_order;
			if (product.type == 'plugin') delete pruned_old_obj.script;
			
			var diff_html = this.getDiffHTML( pruned_old_obj, pruned_new_obj ) || ui.install.no_changes;
			md += "\n### " + substitute(ui.install.json_diff, type_args) + "\n\n";
			md += '<div class="diff_content">' + diff_html + '</div>' + "\n";
			
			if ((product.type == 'plugin') && old_obj.script && obj.script) {
				var diff_html = this.getDiffHTML( old_obj.script, obj.script ) || ui.install.no_changes;
				md += "\n### " + substitute(ui.install.script_diff, type_args) + "\n\n";
				md += '<div class="diff_content">' + diff_html + '</div>' + "\n";
			}
		} // do_replace
		
		md += "\n### " + substitute(ui.install.json, type_args) + "\n";
		md += "\n```json\n" + JSON.stringify(pruned_new_obj, null, "\t") + "\n```\n";
		
		if ((product.type == 'plugin') && obj.command && obj.script) {
			md += "\n### " + substitute(ui.install.script, type_args) + "\n";
			var lang = app.getLangFromBinary(obj.command) || '';
			md += "\n```" + lang + "\n" + obj.script.trim() + "\n```\n";
		}
		else if (product.type == 'extension') {
			var repo_base_url = this.product.repo_url || `https://github.com/${this.product.id}`;
			md += "\n### " + ui.install.extension_warning_title + "\n";
			md += "\n" + substitute(ui.install.extension_warning, {
				author: encode_entities(product.author),
				url: repo_base_url
			}) + "\n";
			obj.restart = true;
		}
		
		var html = '';
		html += '<div class="code_viewer scroll_shadows">';
		html += '<div class="markdown-body">';
		
		html += marked.parse(md, config.ui.marked_config);
		
		html += '</div>'; // markdown-body
		html += '</div>'; // code_viewer
		
		var buttons_html = "";
		buttons_html += '<div class="button mobile_collapse" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
		buttons_html += '<div class="button delete" onClick="Dialog.confirm_click(true)"><i class="mdi mdi-cloud-download-outline">&nbsp;</i>' + config.ui.buttons.confirm_install + '</div>';
		
		Dialog.showSimpleDialog('<span class="danger">' + title + '</span>', html, buttons_html);
		
		// special mode for key capture
		Dialog.active = 'editor';
		Dialog.confirm_callback = function(result) { 
			if (!result) return;
			Dialog.hide();
			
			var api_name = do_replace ? 'app/update' : 'app/create';
			api_name += '_' + item.type;
			
			Dialog.showProgress( 1.0, substitute(config.ui.progress.install_product, { type: opts.name }) );
			
			app.api.post( api_name, obj, function(resp) {
				Dialog.hideProgress();
				app.cacheBust = hires_time_now();
				
				if (product.type == 'extension') {
					app.showMessage('success', substitute(config.ui.messages.marketplace_install_started, product_args));
				}
				else {
					app.showMessage('success', substitute(config.ui.messages.marketplace_installed, product_args));
					self.confettiParty();
					
					// create/update entry in app[list] due to race condition with ws broadcast
					var new_obj = resp[ opts.name ];
					var idx = find_object_idx(app[ opts.list ], { id: new_obj.id });
					if (idx == -1) app[ opts.list ].push(new_obj);
					else app[ opts.list ][idx] = new_obj;
					
					Nav.refresh();
				}
				
			} ); // api.post
		};
		
		this.highlightCodeBlocks('#dialog .markdown-body');
	}
	
	onScrollDelay() {
		// called on scroll (debounced)
		if (this.args && (this.args.sub == 'search')) this.lazyLoadImages();
	}
	
	onDeactivate() {
		// called when page is deactivated
		this.cleanupBoxButtonFloater();
		this.div.html('');
		
		delete this.lastSearchResp;
		delete this.products;
		delete this.product;
		delete this.installed;
		
		return true;
	}
	
};
