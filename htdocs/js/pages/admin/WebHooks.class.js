// Admin Page -- Web Hooks Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.WebHooks = class WebHooks extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'ewh';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_web_hooks', 'edit_web_hooks', 'delete_web_hooks')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show web hook list
		app.setWindowTitle('web_hook_list');
		app.setHeaderTitle('web_hook_list');
		
		// use web hooks in app cache
		this.receive_web_hooks({
			code: 0,
			rows: app.web_hooks,
			list: { length: app.web_hooks.length }
		});
	}
	
	receive_web_hooks(resp) {
		// receive all web hooks from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.web_hooks = resp.rows;
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.web_hooks;
		html += '</div>';
		html += '<div class="box_content table">';
		
		var opts = {
			// Keep the catalog columns aligned with the collapse rules in responsive.css.
			id: 't_wh_hooks',
			rows: this.web_hooks,
			grid_template_columns: 'min-content auto auto auto auto auto auto',
			class: 'data_grid webhook_grid'
		};
		
		html += this.getBasicGrid( opts, function(item, idx) {
			var actions = [];
			if (app.hasPrivilege('edit_web_hooks')) actions.push( `<button class="link" onClick="$P().edit_web_hook(${idx})"><b>${config.ui.links.edit}</b></button>` );
			if (app.hasPrivilege('delete_web_hooks')) actions.push( `<button class="link danger" onClick="$P().delete_web_hook(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var tds = [
				'<div class="td_drag_handle" style="cursor:default">' + self.getFormCheckbox({
					checked: item.enabled,
					onChange: '$P().toggle_web_hook_enabled(this,' + idx + ')'
				}) + '</div>',
				'<b>' + self.getNiceWebHook(item, app.hasPrivilege('edit_web_hooks')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				'<span class="">' + item.url + '</span>',
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="' + self.getNiceDateTimeText(item.created) + '">' + self.getNiceDate(item.created) + '</span>',
				actions.join(' | ')
			];
			
			if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_web_hooks', 'edit_web_hooks')) html += `<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>${config.ui.buttons.import_file}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>${config.ui.buttons.revision_history}</span></div>`;
			if (app.hasPrivilege('create_web_hooks')) html += `<div class="button default" id="btn_new" onClick="$P().edit_web_hook(-1)"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>${config.ui.buttons.new_web_hook}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	toggle_web_hook_enabled(elem, idx) {
		// toggle web hook checkbox, actually do the enable/disable here, update row
		var self = this;
		var item = this.web_hooks[idx];
		
		if (config.alt_to_toggle && !app.lastClick.altKey) {
			$(elem).prop('checked', !$(elem).is(':checked'));
			return app.showMessage('warning', 'alt_to_toggle', 8);
		}
		
		item.enabled = !!$(elem).is(':checked');
		
		app.api.post( 'app/update_web_hook', item, function(resp) {
			if (!self.active) return; // sanity
			
			if (item.enabled) $(elem).closest('ul').removeClass('disabled');
			else $(elem).closest('ul').addClass('disabled');
		} );
	}
	
	edit_web_hook(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#WebHooks?sub=edit&id=' + this.web_hooks[idx].id );
		else if (app.isAdmin()) this.showNewWebHookDialog();
		else Nav.go( '#WebHooks?sub=new' );
	}
	
	showNewWebHookDialog() {
		// show dialog with template selector
		// Note: for admins only, as this creates a secret vault too
		var self = this;
		var btn = ['plus-circle', config.ui.buttons.create_web_hook];
		var html = '';
		
		html += '<div class="dialog_box_content scroll maximize">';
		
		html += this.getFormRow({
			id: 'd_nwh_template',
			content: this.getFormMenuSingle({
				id: 'fe_nwh_template',
				options: config.ui.new_hook_templates,
				value: ''
			})
		});
		
		// description
		html += this.getFormRow({
			id: 'd_nwh_desc',
			content: '<div id="s_nwh_desc" class="markdown-body"></div>'
		});
		
		// event params
		html += this.getFormRow({
			id: 'd_nwh_params',
			content: '<div id="d_nwh_param_editor" class="plugin_param_editor_cont"></div>'
		});
		
		html += '</div>';
		Dialog.confirm( 'new_web_hook', html, btn, function(result) {
			if (!result) return;
			
			var template_id = $('#fe_nwh_template').val();
			var template = find_object( config.ui.new_hook_templates, { id: template_id } );
			
			var params = self.getParamValues(template.fields);
			if (!params) return; // validation error
			
			Dialog.hide();
			
			if (!template_id) {
				// no template selected, so create hook from scratch
				Nav.go( '#WebHooks?sub=new' );
				return;
			}
			
			// first create the web hook, so we can get the ID
			var web_hook = deep_copy_object(template);
			delete web_hook.fields;
			delete web_hook.id;
			
			// look for dupe title, uniqueify if required
			if (find_object(app.web_hooks, { title: web_hook.title } )) {
				var num = 2;
				while (find_object(app.web_hooks, { title: web_hook.title + ' ' + num })) { num++; }
				web_hook.title += ' ' + num;
			}
			
			Dialog.showProgress( 1.0, 'create_web_hook' );
			
			app.api.post( 'app/create_web_hook', web_hook, function(resp) {
				var hook_id = resp.web_hook.id;
				
				// update client copy if ws hasn't sent the update yet (race cond)
				if (!find_object(app.web_hooks, { id: hook_id })) {
					app.web_hooks.push( resp.web_hook );
				}
				
				// now create the secret vault
				var secret = {
					title: substitute(config.ui.titles.web_hook_credentials, { title: web_hook.title }),
					enabled: true,
					icon: '',
					notes: substitute(config.ui.labels.web_hook_credentials_notes, { title: web_hook.title }),
					events: [],
					categories: [],
					plugins: [],
					web_hooks: [ hook_id ], // link to our new web hook
					fields: Object.keys(params).map( function(key) { return { name: key, value: '' + params[key] }; } )
				};
				
				app.api.post( 'app/create_secret', secret, function(resp) {
					// all done
					app.cacheBust = hires_time_now();
					Dialog.hideProgress();
					app.showMessage('success', 'web_hook_created');
					Nav.go( '#WebHooks?sub=edit&id=' + hook_id );
				} ); // app/create_secret
			} ); // app/create_web_hook
		}); // Dialog.confirm
		
		SingleSelect.init( $('#fe_nwh_template') );
		
		var change_template = function() {
			var template_id = $('#fe_nwh_template').val();
			var template = find_object( config.ui.new_hook_templates, { id: template_id } );
			
			$('#s_nwh_desc').html( marked.parse(template.notes, config.ui.marked_config) );
			
			if (!template_id) {
				$('#d_nwh_params').hide();
				// $('#btn_dialog_confirm').html(``);
				Dialog.autoResize();
				return;
			}
			
			$('#d_nwh_param_editor').html( self.getParamEditor(template.fields, {}) ).buttonize();
			$('#d_nwh_params').show();
			Dialog.autoResize();
		};
		
		$('#fe_nwh_template').on('change', change_template);
		change_template();
	}
	
	delete_web_hook(idx) {
		// delete web hook from search results
		this.web_hook = this.web_hooks[idx];
		this.show_delete_web_hook_dialog();
	}
	
	go_history() {
		Nav.go( '#WebHooks?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([ 'web_hook_list', 'web_hook_revision_history' ]);
		app.setWindowTitle( config.ui.titles.web_hook_history );
		
		this.goRevisionHistory({
			activityType: 'web_hooks',
			itemKey: 'web_hook',
			editPageID: 'WebHooks',
			itemMenu: {
				label: '<i class="icon mdi mdi-webhook">&nbsp;</i>' + config.ui.labels.web_hook_filter,
				options: [['', config.ui.menu_bits.any_web_hook]].concat( app.web_hooks ),
				default_icon: 'webhook'
			}
		});
	}
	
	gosub_new(args) {
		// create new web hook
		var html = '';
		app.setWindowTitle('new_web_hook');
		
		app.setHeaderNav([ 'web_hook_list', 'new_web_hook' ]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_web_hook;
			html += `<div class="box_subtitle"><a href="#WebHooks?sub=list">${config.ui.links.back_to_web_hook_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		if (this.clone) {
			this.web_hook = this.clone;
			delete this.clone;
			app.showMessage('info', 'web_hook_clone_draft', 8);
		}
		else {
			this.web_hook = {
				"id": "",
				"title": "",
				"enabled": true,
				"url": "",
				"method": "POST",
				"headers": [
					{ "name": "Content-Type", "value": "application/json" },
					{ "name": "User-Agent", "value": "xyOps/WebHook" }
				],
				"body": JSON.stringify({ content: '[description]', text: '[description]' }, null, "\t"),
				"timeout": 30,
				"retries": 0,
				"follow": false,
				"ssl_cert_bypass": false,
				"max_per_day": 0,
				"notes": ""
			};
		}
		this.headers = this.web_hook.headers;
		
		html += this.get_web_hook_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button mobile_collapse" onClick="$P().cancel_web_hook_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_new_web_hook()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.create_web_hook}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		// MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_ewh_icon, #fe_ewh_method') );
		RelativeTime.init( $('#fe_ewh_timeout') );
		// this.updateAddRemoveMe('#fe_ewh_email');
		$('#fe_ewh_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditor();
		this.setupEditTriggers();
	}
	
	cancel_web_hook_edit() {
		// cancel editing web hook and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#WebHooks?sub=list' );
	}
	
	do_new_web_hook(force) {
		// create new web hook
		app.clearError();
		var web_hook = this.get_web_hook_form_json();
		if (!web_hook) return; // error
		
		this.web_hook = web_hook;
		
		Dialog.showProgress( 1.0, 'create_web_hook' );
		app.api.post( 'app/create_web_hook', web_hook, this.new_web_hook_finish.bind(this) );
	}
	
	new_web_hook_finish(resp) {
		// new web hook created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('WebHooks?sub=list');
		app.showMessage('success', 'web_hook_created');
	}
	
	gosub_edit(args) {
		// edit web hook subpage
		this.loading();
		app.api.post( 'app/get_web_hook', { id: args.id }, this.receive_web_hook.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_web_hook(resp) {
		// edit existing web hook
		var html = '';
		
		if (this.args.rollback && this.rollbackData) {
			resp.web_hook = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.web_hook.revision }));
		}
		
		if (!Array.isArray(resp.web_hook.headers)) {
			// preventing crash re: issue # 238, will remove later
			resp.web_hook.headers = [];
		}
		
		this.web_hook = resp.web_hook;
		this.headers = this.web_hook.headers;
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.edit_web_hook, { title: this.web_hook.title }) );
		
		app.setHeaderNav([
			'web_hook_list',
			{ icon: this.web_hook.icon || 'webhook', title: encode_entities(this.web_hook.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += config.ui.titles.edit_web_hook_details;
			html += `<div class="box_subtitle"><a href="#WebHooks?sub=list">${config.ui.links.back_to_web_hook_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_web_hook_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button cancel mobile_collapse" onClick="$P().cancel_web_hook_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.close}</span></div>`;
			html += `<div class="button danger mobile_collapse" onClick="$P().show_delete_web_hook_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_clone()"><i class="mdi mdi-content-copy">&nbsp;</i><span>${config.ui.buttons.clone}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_test_web_hook()"><i class="mdi mdi-test-tube">&nbsp;</i><span>${config.ui.buttons.test}</span></div>`;
			html += `<div class="button secondary mobile_collapse sm_hide" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			// html += '<div class="button secondary mobile_collapse sm_hide" onClick="$P().go_edit_history()"><i class="mdi mdi-history">&nbsp;</i><span>History...</span></div>';
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_web_hook()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.save_changes}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ewh_icon, #fe_ewh_method') );
		RelativeTime.init( $('#fe_ewh_timeout') );
		// this.updateAddRemoveMe('#fe_ewh_email');
		this.setupBoxButtonFloater();
		this.setupEditor();
		this.setupEditTriggers();
		this.checkUserEditWarning('web hook');
	}
	
	do_clone() {
		// make copy of web hook and jump over to new
		app.clearError();
		var web_hook = this.get_web_hook_form_json();
		if (!web_hook) return; // error
		
		var clone = deep_copy_object(web_hook);
		clone.title = substitute(config.ui.titles.copy_of, { title: clone.title });
		delete clone.id;
		delete clone.created;
		delete clone.modified;
		delete clone.revision;
		delete clone.username;
		
		this.clone = clone;
		$('.button.save').removeClass('primary');
		Nav.go('WebHooks?sub=new');
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var web_hook = this.get_web_hook_form_json();
		if (!web_hook) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.web_hook.name,
			dataType: 'web_hook',
			api: this.args.id ? 'update_web_hook' : 'create_web_hook',
			data: web_hook
		});
	}
	
	go_edit_history() {
		Nav.go( '#WebHooks?sub=history&id=' + this.web_hook.id );
	}
	
	do_test_web_hook() {
		// test web hook and display markdown result
		var self = this;
		if (this.div.find('.button.save').hasClass('primary')) return app.doError('test_requires_saved_changes');
		
		app.clearError();
		var web_hook = this.get_web_hook_form_json();
		if (!web_hook || !web_hook.id) return; // error
		
		this.web_hook = web_hook;
		
		var btn = ['open-in-new', config.ui.buttons.test_hook];
		
		// privilege check
		if (!app.requirePrivilege('create_events')) return;
		if (!app.requirePrivilege('run_jobs')) return;
		
		if (!app.categories.length) return app.doError('test_no_categories');
		var cat_def = find_object( app.categories, { id: 'general' } ) || app.categories[0];
		
		if (!app.groups.length) return app.doError('test_no_groups');
		var grp_def = find_object( app.groups, { id: 'main' } ) || app.groups[0];
		
		if (!find_object( app.plugins, { id: 'testplug' } )) return app.doError('test_no_plugin');
		
		var html = '';
		html += `<div class="dialog_intro">${config.ui.intros.test_web_hook}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// result
		html += this.getFormRow({
			id: 'd_epd_result',
			content: this.getFormMenuSingle({
				id: 'fe_epd_result',
				value: app.getPref('tap_result') || ''
			})
		});
		
		// custom text
		html += this.getFormRow({
			id: 'd_epd_text',
			content: this.getFormTextarea({
				id: 'fe_epd_text',
				rows: 3,
				class: 'monospace',
				autocomplete: 'off',
				maxlength: 8192,
				value: ''
			})
		});
		
		html += '</div>';
		Dialog.confirm( 'test_web_hook', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var result = $('#fe_epd_result').val();
			if (!result) return app.badField('#fe_epd_result');
			app.setPref('tap_result', result);
			
			var text = $('#fe_epd_text').val();
			
			var event = {
				enabled: true,
				title: config.ui.titles.test_event,
				icon: 'test-tube',
				category: cat_def.id,
				targets: [ grp_def.id ],
				algo: 'random',
				plugin: 'testplug',
				params: { 
					duration: 1,
					action: ucfirst(result)
				},
				triggers: [
					{ type: "manual", enabled: true }
				],
				actions: [
					{ type: 'web_hook', enabled: true, condition: "complete", web_hook: web_hook.id, text: text },
					{ type: "delete", enabled: true, condition: "complete" }
				],
				limits: [],
				fields: [],
				tags: [],
				notes: config.ui.labels.test_event_notes
			};
			
			var job = deep_copy_object(event);
			job.test = true;
			job.test_actions = false;
			job.test_limits = false;
			job.label = config.ui.labels.test_job;
			
			// pre-open new window/tab for job details
			var win = window.open('', '_blank');
			
			app.api.post( 'app/create_event', event, function(resp) {
				// now run the job
				if (!self.active) return; // sanity
				job.id = resp.event.id;
				
				app.api.post( 'app/run_event', job, function(resp) {
					// Dialog.hideProgress();
					if (!self.active) return; // sanity
					
					// jump immediately to live details page in new window
					win.location.href = '#Job?id=' + resp.id + '&action=1';
				}, 
				function(err) {
					// capture error so we can close the window we just opened
					win.close();
					app.doError('api_error', { err: { description: encode_entities(err.description) } });
				}); // run_event error
			},
			function(err) {
				win.close();
				app.doError('api_error', { err: { description: encode_entities(err.description) } });
			} ); // create_event error
			
			Dialog.hide();
		}); // Dialog.confirm
		
		SingleSelect.init( $('#fe_epd_result') );
		Dialog.autoResize();
	}
	
	do_save_web_hook() {
		// save changes to web hook
		app.clearError();
		var web_hook = this.get_web_hook_form_json();
		if (!web_hook) return; // error
		
		this.web_hook = web_hook;
		
		Dialog.showProgress( 1.0, 'save_web_hook' );
		app.api.post( 'app/update_web_hook', web_hook, this.save_web_hook_finish.bind(this) );
	}
	
	save_web_hook_finish(resp) {
		// new web hook saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'WebHooks?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'web_hook_saved');
	}
	
	get_web_hook_dependants(hook) {
		// get lists of things that depend on the current web hook
		var self = this;
		var flows = {};
		var events = {};
		var cats = {};
		var groups = {};
		var alerts = {};
		
		if (!hook) hook = this.web_hook;
		
		app.events.forEach( function(event) {
			(event.actions || []).forEach( function(action) {
				if ((action.type == 'web_hook') && (action.web_hook == hook.id)) {
					if (event.workflow) flows[ event.id ] = 1; else events[ event.id ] = 1;
				}
			} );
			
			if (event.workflow && event.workflow.nodes) event.workflow.nodes.forEach( function(node) {
				if ((node.type == 'action') && node.data && node.data.web_hook && (node.data.web_hook == hook.id)) flows[ event.id ] = 1;
			} );
		} ); // foreach event
		
		app.alerts.forEach( function(alert) {
			if (find_object(alert.actions || [], { type: 'web_hook', web_hook: hook.id })) alerts[ alert.id ] = 1;
		} );
		
		// categories
		app.categories.forEach( function(cat) {
			(cat.actions || []).forEach( function(action) {
				if ((action.type == 'web_hook') && (action.web_hook == hook.id)) cats[ cat.id ] = 1;
			} );
		} );
		
		// groups
		app.groups.forEach( function(group) {
			(group.alert_actions || []).forEach( function(action) {
				if ((action.type == 'web_hook') && (action.web_hook == hook.id)) groups[ group.id ] = 1;
			} );
		} );
		
		var info = {
			events: Object.keys(events),
			workflows: Object.keys(flows),
			categories: Object.keys(cats),
			groups: Object.keys(groups),
			alerts: Object.keys(alerts)
		};
		
		if (!info.events.length && !info.workflows.length && !info.categories.length && !info.groups.length && !info.alerts.length) return false;
		else return info;
	}
	
	show_delete_web_hook_dialog() {
		// show dialog confirming web_hook delete action
		var self = this;
		
		var title = encode_entities(this.web_hook.title);
		var deps = this.get_web_hook_dependants();
		if (!deps) {
			// No dependants, so show the simple prompt.
			var message = substitute(config.ui.messages.web_hook_delete_confirm, { title });
			Dialog.confirmDanger( 'delete_web_hook', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
				if (result) {
					Dialog.showProgress( 1.0, 'delete_web_hook' );
					app.api.post( 'app/delete_web_hook', self.web_hook, self.delete_web_hook_finish.bind(self) );
				}
			} );
			return;
		}
		
		// show user a summary of hook's dependants
		var dependants = marked.parse(this.get_plugin_deps_markdown(deps), config.ui.marked_config);
		var html = '';
		
		html += '<div class="code_viewer scroll_shadows">';
		html += '<div class="markdown-body">';
		
		html += substitute(config.ui.messages.web_hook_delete_dependants, { title, dependants });
		
		html += '</div>'; // markdown-body
		html += '</div>'; // code_viewer
		
		var buttons_html = "";
		buttons_html += `<div class="button mobile_collapse" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
		buttons_html += `<div class="button delete" onClick="Dialog.confirm_click(true)"><i class="mdi mdi-trash-can">&nbsp;</i>${config.ui.buttons.confirm_delete}</div>`;
		
		Dialog.showSimpleDialog('<span class="danger">' + config.ui.titles.delete_web_hook + '</span>', html, buttons_html);
		
		// special mode for key capture
		Dialog.active = 'editor';
		Dialog.confirm_callback = function(result) { 
			if (!result) return;
			Dialog.showProgress( 1.0, 'delete_web_hook' );
			app.api.post( 'app/delete_web_hook', self.web_hook, self.delete_web_hook_finish.bind(self) );
		};
		
		self.highlightCodeBlocks('#dialog .markdown-body');
	}
	
	delete_web_hook_finish(resp) {
		// finished deleting web hook
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('WebHooks?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.web_hook_deleted, { title: encode_entities(this.web_hook.title) }));
	}
	
	get_web_hook_edit_html() {
		// get html for editing an web hook (or creating a new one)
		var html = '';
		var web_hook = this.web_hook;
		
		if (web_hook.id) {
			// web hook id
			html += this.getFormRow({
				id: 'd_ewh_id',
				content: this.getFormText({
					id: 'fe_ewh_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: web_hook.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_ewh_title',
			content: this.getFormText({
				id: 'fe_ewh_title',
				spellcheck: 'false',
				value: web_hook.title
			})
		});
		
		// enabled
		html += this.getFormRow({
			id: 'd_ewh_enabled',
			content: this.getFormCheckbox({
				id: 'fe_ewh_enabled',
				checked: web_hook.enabled
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_ewh_icon',
			content: this.getFormMenuSingle({
				id: 'fe_ewh_icon',
				options: [{ id: '', title: config.ui.menu_bits.generic_none }].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: web_hook.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// url
		html += this.getFormRow({
			id: 'd_ewh_url',
			content: this.getFormText({
				id: 'fe_ewh_url',
				type: 'text',
				spellcheck: 'false',
				autocomplete: 'off',
				placeholder: 'https://',
				value: web_hook.url
			})
		});
		
		// method
		html += this.getFormRow({
			id: 'd_ewh_method',
			content: this.getFormMenuSingle({
				id: 'fe_ewh_method',
				options: [ 'GET', 'HEAD', 'POST', 'PUT', 'DELETE' ],
				value: web_hook.method
			})
		});
		
		// headers
		// (requires this.headers to be populated)
		html += this.getFormRow({
			id: 'd_ewh_headers',
			content: '<div id="d_ewh_header_table">' + this.getHeaderGrid() + '</div>'
		});
		
		// body
		html += this.getFormRow({
			id: 'd_editor',
			content: '<div onClick="$P().editor.focus()">' + this.getFormTextarea({
				id: 'fe_editor',
				rows: 5,
				class: 'monospace',
				spellcheck: 'false',
				value: web_hook.body
			}) + '</div>'
		});
		
		// timeout
		html += this.getFormRow({
			id: 'd_ewh_timeout',
			content: this.getFormRelativeTime({
				id: 'fe_ewh_timeout',
				value: web_hook.timeout
			})
		});
		
		// retries
		html += this.getFormRow({
			id: 'd_ewh_retries',
			content: this.getFormText({
				id: 'fe_ewh_retries',
				type: 'number',
				// class: 'monospace',
				spellcheck: 'false',
				maxlength: 3,
				min: 0,
				max: 999,
				value: web_hook.retries
			})
		});
		
		// follow
		html += this.getFormRow({
			id: 'd_ewh_follow',
			content: this.getFormCheckbox({
				id: 'fe_ewh_follow',
				checked: web_hook.follow
			})
		});
		
		// ssl cert bypass
		html += this.getFormRow({
			id: 'd_ewh_ssl_cert_bypass',
			content: this.getFormCheckbox({
				id: 'fe_ewh_ssl_cert_bypass',
				checked: web_hook.ssl_cert_bypass
			})
		});
		
		// max per day
		html += this.getFormRow({
			id: 'd_ewh_max_per_day',
			content: this.getFormText({
				id: 'fe_ewh_max_per_day',
				type: 'number',
				// class: 'monospace',
				spellcheck: 'false',
				maxlength: 5,
				min: 0,
				max: 9999999,
				value: web_hook.max_per_day || 0
			})
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_ewh_notes',
			content: this.getFormTextarea({
				id: 'fe_ewh_notes',
				rows: 5,
				value: web_hook.notes
			})
		});
		
		return html;
	}
	
	renderHeaderEditor() {
		// render header editor
		var dom_prefix = this.dom_prefix;
		var html = this.getHeaderGrid();
		this.div.find('#d_' + dom_prefix + '_header_table').html( html ).buttonize();
	}
	
	getHeaderGrid() {
		// get html for header grid
		var self = this;
		var html = '';
		var add_link = `<div class="button small secondary" onClick="$P().editHeader(-1)"><i class="mdi mdi-plus-circle-outline">&nbsp;</i>${config.ui.buttons.new_header}</div>`;
		
		var targs = {
			id: 't_ewh_headers',
			rows: this.headers,
			class: 'data_grid',
			empty_msg: add_link,
			always_append_empty_msg: true
		};
		
		html += this.getCompactGrid(targs, function(item, idx) {
			var links = [];
			links.push( `<button class="link" onClick="$P().editHeader(${idx})"><b>${config.ui.links.edit}</b></button>` );
			links.push( `<button class="link danger" onClick="$P().deleteHeader(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var tds = [
				'<div class="td_big ellip monospace"><i class="mdi mdi-form-textbox">&nbsp;</i><a class="link" onClick="$P().editHeader('+idx+')">' + encode_entities(item.name) + '</a></div>',
				'<div class="ellip monospace">' + encode_entities(item.value) + '</div>',
				'<div class="ellip">' + links.join(' | ') + '</div>'
			];
			
			// if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getCompactGrid
		
		return html;
	}
	
	editHeader(idx) {
		// show dialog to edit header
		// header: { name, value }
		var self = this;
		var header = (idx > -1) ? this.headers[idx] : { name: '', value: '' };
		var title = (idx > -1) ? 'edit_header' : 'new_header';
		var btn = (idx > -1) ? ['check-circle', config.ui.buttons.accept] : ['plus-circle', config.ui.buttons.add_header];
		
		var html = '<div class="dialog_box_content scroll">';
		
		html += this.getFormRow({
			id: 'd_eh_name',
			content: this.getFormText({
				id: 'fe_eh_name',
				class: 'monospace',
				spellcheck: 'false',
				autocomplete: 'off',
				maxlength: 8192,
				placeholder: '',
				value: header.name || ''
			})
		});
		
		html += this.getFormRow({
			id: 'd_eh_value',
			content: this.getFormText({
				id: 'fe_eh_value',
				class: 'monospace',
				spellcheck: 'false',
				maxlength: 8192,
				placeholder: '',
				value: header.value || ''
			})
		});
		
		html += '</div>';
		Dialog.confirm( title, html, btn, function(result) {
			if (!result) return;
			
			header = {
				name: $('#fe_eh_name').val(),
				value: $('#fe_eh_value').val()
			};
			
			if (!header.name.match(/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/)) {
				return app.badField('fe_eh_name');
			}
			if (!header.value.match(/^[\t\x20-\x7E\x80-\xFF]*$/)) {
				return app.badField('fe_eh_value');
			}
			
			// see if we need to add or replace
			if (idx == -1) {
				self.headers.push(header);
			}
			else self.headers[idx] = header;
			
			// keep list sorted
			sort_by(self.headers, 'name');
			
			self.renderHeaderEditor();
			self.triggerEditChange();
			Dialog.hide();
		} ); // Dialog.confirm
		
		if (idx == -1) $('#fe_eh_name').focus();
		
		Dialog.autoResize();
	}
	
	deleteHeader(idx) {
		// delete selected header
		this.headers.splice( idx, 1 );
		this.renderHeaderEditor();
		this.triggerEditChange();
	}
	
	get_web_hook_form_json() {
		// get api key elements from form, used for new or edit
		var web_hook = this.web_hook;
		
		web_hook.title = $('#fe_ewh_title').val().trim();
		web_hook.enabled = $('#fe_ewh_enabled').is(':checked') ? true : false;
		web_hook.icon = $('#fe_ewh_icon').val();
		
		web_hook.url = $('#fe_ewh_url').val();
		web_hook.method = $('#fe_ewh_method').val();
		web_hook.body = this.editor.getValue();
		web_hook.timeout = parseInt( $('#fe_ewh_timeout').val() );
		web_hook.retries = parseInt( $('#fe_ewh_retries').val() );
		web_hook.follow = $('#fe_ewh_follow').is(':checked') ? true : false;
		web_hook.ssl_cert_bypass = $('#fe_ewh_ssl_cert_bypass').is(':checked') ? true : false;
		web_hook.max_per_day = parseInt( $('#fe_ewh_max_per_day').val() );
		web_hook.notes = $('#fe_ewh_notes').val();
		
		if (!web_hook.title.length) {
			return app.badField('#fe_ewh_title');
		}
		if (!web_hook.url.match(/^(?:https?:\/\/|\{\{)/i)) {
			return app.badField('#fe_ewh_url');
		}
		
		return web_hook;
	}
	
	onResize() {
		// resize codemirror to match
		this.handleEditorResize();
	}
	
	onThemeChange(theme) {
		// change codemirror theme too
		this.handleEditorThemeChange(theme);
	}
	
	onDataUpdate(key, data) {
		// refresh list if web_hooks were updated
		if ((key == 'web_hooks') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		this.killEditor();
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
