// Admin Page -- Alerts Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.AlertSetup = class AlertSetup extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'ea';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_alerts', 'edit_alerts', 'delete_alerts')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show alert list
		var nav = config.ui.nav.alert_setup;
		app.setWindowTitle( nav.title );
		app.setHeaderTitle( `<i class="mdi mdi-${nav.icon}">&nbsp;</i>${nav.title}` );
		
		// this.loading();
		// app.api.post( 'app/get_alerts', copy_object(args), this.receive_alerts.bind(this) );
		
		// use alerts in app cache
		this.receive_alerts({
			code: 0,
			rows: app.alerts,
			list: { length: app.alerts.length }
		});
	}
	
	receive_alerts(resp) {
		// receive all alerts from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.alerts = resp.rows;
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.alert_definitions;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .alert_grid in responsive.css.
		var grid_opts = {
			id: 't_ea_alerts',
			rows: this.alerts,
			class: 'data_grid alert_grid',
			grid_template_columns: 'min-content auto auto auto auto auto auto'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [];
			if (app.hasPrivilege('edit_alerts')) actions.push( `<button class="link" onClick="$P().edit_alert(${idx})"><b>${config.ui.links.edit}</b></button>` );
			if (app.hasPrivilege('delete_alerts')) actions.push( `<button class="link danger" onClick="$P().delete_alert(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var tds = [
				'<div class="td_drag_handle" style="cursor:default">' + self.getFormCheckbox({
					checked: item.enabled,
					onChange: '$P().toggle_alert_enabled(this,' + idx + ')'
				}) + '</div>',
				'<b>' + self.getNiceAlert(item, app.hasPrivilege('edit_alerts')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				self.getNiceGroupList(item.groups, config.ui.menu_bits.generic_all),
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="'+self.getNiceDateTimeText(item.created)+'">'+self.getNiceDate(item.created)+'</span>',
				actions.join(' | ')
			];
			
			if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_alerts', 'edit_alerts')) html += `<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>${config.ui.buttons.import_file}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>${config.ui.buttons.revision_history}</span></div>`;
			if (app.hasPrivilege('create_alerts')) html += `<div class="button default" id="btn_new" onClick="$P().do_new_from_list()"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>${config.ui.buttons.new_alert}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	toggle_alert_enabled(elem, idx) {
		// toggle alert checkbox, actually do the enable/disable here, update row
		var self = this;
		var item = this.alerts[idx];
		
		if (config.alt_to_toggle && !app.lastClick.altKey) {
			$(elem).prop('checked', !$(elem).is(':checked'));
			return app.showMessage('warning', config.ui.messages.alt_to_toggle, 8);
		}
		
		item.enabled = !!$(elem).is(':checked');
		
		app.api.post( 'app/update_alert', item, function(resp) {
			if (!self.active) return; // sanity
			
			if (item.enabled) $(elem).closest('ul').removeClass('disabled');
			else $(elem).closest('ul').addClass('disabled');
		} );
	}
	
	do_new_from_list() {
		// start new alert
		this.edit_alert(-1);
	}
	
	edit_alert(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#AlertSetup?sub=edit&id=' + this.alerts[idx].id );
		else Nav.go( '#AlertSetup?sub=new' );
	}
	
	delete_alert(idx) {
		// delete alert from search results
		this.alert = this.alerts[idx];
		this.show_delete_alert_dialog();
	}
	
	go_history() {
		Nav.go( '#AlertSetup?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([ 'alert_setup', 'alert_revision_history' ]);
		app.setWindowTitle( config.ui.titles.alert_revision_history );
		
		this.goRevisionHistory({
			activityType: 'alerts',
			itemKey: 'alert',
			editPageID: 'AlertSetup',
			itemMenu: {
				label: '<i class="icon mdi mdi-bell-ring-outline">&nbsp;</i>' + config.ui.labels.alert_filter,
				title: config.ui.menu_bits.select_alert,
				options: [['', config.ui.menu_bits.any_alert]].concat( app.alerts ),
				default_icon: 'bell-ring-outline'
			}
		});
	}
	
	gosub_new(args) {
		// create new alert
		var html = '';
		var title = config.ui.nav.new_alert_definition.title;
		app.setWindowTitle( title );
		
		app.setHeaderNav([ 'alert_setup', 'new_alert_definition' ]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += title;
			html += `<div class="box_subtitle"><a href="#AlertSetup?sub=list">${config.ui.links.back_to_alert_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		if (this.clone) {
			this.alert = this.clone;
			delete this.clone;
			app.showMessage('info', config.ui.messages.alert_clone_draft, 8);
		}
		else {
			this.alert = {
				"id": "",
				"title": "",
				"expression": "",
				"samples": 1,
				"message": "",
				"groups": [],
				"enabled": true,
				"actions": []
			};
		}
		this.actions = this.alert.actions; // for action editor
		
		html += this.get_alert_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button phone_collapse" onClick="$P().cancel_alert_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().do_test_alert()"><i class="mdi mdi-test-tube">&nbsp;</i><span>${config.ui.buttons.test}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save" id="btn_save" onClick="$P().do_new_alert()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.create_alert}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_ea_monitor, #fe_ea_icon') );
		this.updateAddRemoveMe('#fe_ea_email');
		$('#fe_ea_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditor('text/plain');
		this.setupEditTriggers();
	}
	
	cancel_alert_edit() {
		// cancel editing alert and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#AlertSetup?sub=list' );
	}
	
	do_new_alert(force) {
		// create new alert
		app.clearError();
		var alert = this.get_alert_form_json();
		if (!alert) return; // error
		
		this.alert = alert;
		
		Dialog.showProgress( 1.0, config.ui.progress.create_alert );
		app.api.post( 'app/create_alert', alert, this.new_alert_finish.bind(this) );
	}
	
	new_alert_finish(resp) {
		// new alert created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('#AlertSetup?sub=list');
		app.showMessage('success', config.ui.messages.alert_created);
	}
	
	gosub_edit(args) {
		// edit alert subpage
		this.loading();
		app.api.post( 'app/get_alert', { id: args.id }, this.receive_alert.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_alert(resp) {
		// edit existing alert
		var html = '';
		if (!this.active) return; // sanity
		
		if (this.args.rollback && this.rollbackData) {
			resp.alert = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.alert.revision }) );
		}
		
		this.alert = resp.alert;
		this.actions = this.alert.actions; // for action editor
		
		app.setWindowTitle( substitute(config.ui.titles.edit_alert, { title: this.alert.title }) );
		
		app.setHeaderNav([
			'alert_setup',
			{ icon: this.alert.icon || 'bell-outline', title: this.alert.title }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += `<div class="button icon right secondary sm_hide" title="${encode_attrib_entities(config.ui.tooltips.alert_invocations)}" onClick="$P().go_alert_history()"><i class="mdi mdi-cloud-search-outline"></i></div>`;
			html += config.ui.titles.edit_alert_details;
			html += `<div class="box_subtitle"><a href="#AlertSetup?sub=list">${config.ui.links.back_to_alert_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_alert_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button cancel mobile_collapse" onClick="$P().cancel_alert_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.close}</span></div>`;
			html += `<div class="button danger mobile_collapse" onClick="$P().show_delete_alert_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_clone()"><i class="mdi mdi-content-copy">&nbsp;</i><span>${config.ui.buttons.clone}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_test_alert()"><i class="mdi mdi-test-tube">&nbsp;</i><span>${config.ui.buttons.test}</span></div>`;
			html += `<div class="button secondary mobile_hide" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_alert()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.save_changes}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_ea_monitor, #fe_ea_icon') );
		this.updateAddRemoveMe('#fe_ea_email');
		this.setupBoxButtonFloater();
		this.setupEditor('text/plain');
		this.setupEditTriggers();
		this.checkUserEditWarning('alert');
	}
	
	go_alert_history() {
		// jump over to alert invocation history for the current alert def
		Nav.go('Alerts?alert=' + this.alert.id);
	}
	
	do_clone() {
		// make copy of alert and jump over to new
		app.clearError();
		var alert = this.get_alert_form_json();
		if (!alert) return; // error
		
		var clone = deep_copy_object(alert);
		clone.title = substitute( config.ui.titles.copy_of, { title: clone.title } );
		delete clone.id;
		delete clone.created;
		delete clone.modified;
		delete clone.revision;
		delete clone.username;
		
		this.clone = clone;
		$('.button.save').removeClass('primary');
		Nav.go('AlertSetup?sub=new');
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var alert = this.get_alert_form_json();
		if (!alert) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.alert.name,
			dataType: 'alert',
			api: this.args.id ? 'update_alert' : 'create_alert',
			data: alert
		});
	}
	
	go_edit_history() {
		Nav.go( '#AlertSetup?sub=history&id=' + this.alert.id );
	}
	
	do_save_alert() {
		// save changes to alert
		app.clearError();
		var alert = this.get_alert_form_json();
		if (!alert) return; // error
		
		this.alert = alert;
		
		Dialog.showProgress( 1.0, config.ui.progress.save_alert );
		app.api.post( 'app/update_alert', alert, this.save_alert_finish.bind(this) );
	}
	
	save_alert_finish(resp) {
		// new alert saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( '#AlertSetup?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', config.ui.messages.alert_saved);
	}
	
	show_delete_alert_dialog() {
		// show dialog confirming alert delete action
		var self = this;
		var message = substitute( config.ui.messages.alert_delete_confirm, { title: encode_entities(this.alert.title) } );
		
		Dialog.confirmDanger( config.ui.titles.delete_alert, message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, config.ui.progress.delete_alert );
				app.api.post( 'app/delete_alert', self.alert, self.delete_alert_finish.bind(self) );
			}
		} );
	}
	
	delete_alert_finish(resp) {
		// finished deleting alert
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('#AlertSetup?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.alert_deleted, { title: encode_entities(this.alert.title) }) );
	}
	
	get_alert_edit_html() {
		// get html for editing an alert (or creating a new one)
		var html = '';
		var alert = this.alert;
		
		if (alert.id) {
			// alert id
			html += this.getFormRow({
				id: 'd_ea_id',
				content: this.getFormText({
					id: 'fe_ea_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: alert.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_ea_title',
			content: this.getFormText({
				id: 'fe_ea_title',
				spellcheck: 'false',
				autocomplete: 'off',
				value: alert.title
			})
		});
		
		// enabled
		html += this.getFormRow({
			id: 'd_ea_enabled',
			content: this.getFormCheckbox({
				id: 'fe_ea_enabled',
				checked: alert.enabled
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_ea_icon',
			content: this.getFormMenuSingle({
				id: 'fe_ea_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: alert.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// groups
		html += this.getFormRow({
			id: 'd_ea_groups',
			content: this.getFormMenuMulti({
				id: 'fe_ea_groups',
				options: app.groups,
				values: alert.groups,
				default_icon: 'server-network',
				'data-hold': 1
				// 'data-shrinkwrap': 1
			})
		});
		
		// expression
		html += this.getFormRow({
			id: 'd_ea_expression',
			content: this.getFormText({
				id: 'fe_ea_expression',
				spellcheck: 'false',
				autocomplete: 'off',
				class: 'monospace',
				value: alert.expression
			}),
			suffix: `<div class="form_suffix_icon mdi mdi-database-search-outline" title="${config.ui.tooltips.server_data_explorer}" onClick="$P().openServerDataExplorer(this)"></div>`
		});
		
		// message
		html += this.getFormRow({
			id: 'd_editor',
			content: '<div onClick="$P().editor.focus()">' + this.getFormTextarea({
				id: 'fe_editor',
				rows: 5,
				class: 'monospace',
				value: alert.message
			}) + '</div>',
			suffix: `<div class="form_suffix_icon mdi mdi-database-search-outline" title="${config.ui.tooltips.server_data_explorer}" onClick="$P().openServerDataExplorer(this,true)"></div>`
		});
		
		// samples
		html += this.getFormRow({
			id: 'd_ea_samples',
			content: this.getFormText({
				id: 'fe_ea_samples',
				type: 'number',
				min: '1',
				max: '59',
				placeholder: '1',
				value: alert.samples
			})
		});
		
		// monitor overlay
		html += this.getFormRow({
			id: 'd_ea_monitor',
			content: this.getFormMenuSingle({
				id: 'fe_ea_monitor',
				options: [['', config.ui.menu_bits.generic_none]].concat(app.monitors),
				value: alert.monitor_id || '',
				default_icon: 'chart-line'
			})
		});
		
		// limit jobs
		html += this.getFormRow({
			id: 'd_ea_limit_jobs',
			content: this.getFormCheckbox({
				id: 'fe_ea_limit_jobs',
				checked: alert.limit_jobs
			})
		});
		
		// abort jobs
		html += this.getFormRow({
			id: 'd_ea_abort_jobs',
			content: this.getFormCheckbox({
				id: 'fe_ea_abort_jobs',
				checked: alert.abort_jobs
			})
		});
		
		// exclusive actions
		html += this.getFormRow({
			id: 'd_ea_exclusive_actions',
			content: this.getFormCheckbox({
				id: 'fe_ea_exclusive_actions',
				checked: alert.exclusive_actions
			})
		});
		
		// actions
		// (requires this.actions to be populated)
		html += this.getFormRow({
			id: 'd_ea_job_actions',
			content: '<div id="d_ea_jobact_table">' + this.getJobActionTable() + '</div>'
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_ea_notes',
			content: this.getFormTextarea({
				id: 'fe_ea_notes',
				rows: 5,
				value: alert.notes
			})
		});
		
		return html;
	}
	
	get_alert_form_json() {
		// get api key elements from form, used for new or edit
		var alert = this.alert;
		
		alert.title = $('#fe_ea_title').val().trim();
		alert.enabled = $('#fe_ea_enabled').is(':checked') ? true : false;
		alert.icon = $('#fe_ea_icon').val();
		alert.groups = $('#fe_ea_groups').val();
		alert.expression = $('#fe_ea_expression').val();
		alert.samples = parseInt( $('#fe_ea_samples').val() ) || 1;
		alert.message = this.editor.getValue().trim();
		alert.monitor_id = $('#fe_ea_monitor').val();
		alert.limit_jobs = $('#fe_ea_limit_jobs').is(':checked') ? true : false;
		alert.abort_jobs = $('#fe_ea_abort_jobs').is(':checked') ? true : false;
		alert.exclusive_actions = $('#fe_ea_exclusive_actions').is(':checked') ? true : false;
		alert.notes = $('#fe_ea_notes').val();
		
		if (!alert.title.length) {
			return app.badField('#fe_ea_title');
		}
		if (!alert.expression.length) {
			return app.badField('#fe_ea_expression');
		}
		
		return alert;
	}
	
	editJobAction(idx) {
		// show dialog to select actions for alert (overrides base one in PageUtils)
		// action: { condition, type, email?, url? }
		var self = this;
		var action = (idx > -1) ? this.actions[idx] : { condition: 'alert_new', type: 'email', email: '', enabled: true };
		var title = (idx > -1) ? config.ui.titles.edit_alert_action : config.ui.titles.new_alert_action;
		var btn = (idx > -1) ? ['check-circle', config.ui.buttons.accept] : ['plus-circle', config.ui.buttons.add_action];
		
		this.showEditJobActionDialog({
			action: action,
			title: title,
			btn: btn,
			show_condition: true,
			conditions: config.ui.menus.alert_action_condition_menu,
			alert: true,
			
			action_type_filter: function(item) { 
				// filter out unsupported actions for alerts
				return !item.id.match(/^(disable|delete|store|fetch|suspend|tag|label)$/); 
			},
			
			callback: function(action) {
				// see if we need to add or replace
				if (idx == -1) {
					self.actions.push(action);
				}
				else self.actions[idx] = action;
				
				// keep list sorted by condition reverse (so alert_new comes first)
				sort_by(self.actions, 'condition', { dir: -1 });
				
				self.renderJobActionEditor();
				self.triggerEditChange();
			}
		});
	}
	
	do_test_alert() {
		// open dialog for testing alert on select server
		var self = this;
		var title = config.ui.titles.test_alert;
		var html = '';
		
		app.clearError();
		var alert = this.get_alert_form_json();
		if (!alert) return; // error
		
		var servers = this.getCategorizedServers(true);
		if (!servers.length) return app.doError('sde_no_servers');
		
		html += `<div class="dialog_intro">${config.ui.intros.test_alert}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// server picker
		html += this.getFormRow({
			id: 'd_ex_server',
			content: this.getFormMenuSingle({
				id: 'fe_ex_server',
				options: servers,
				value: app.getPref('sta_server') || app.getPref('sde_server') || '',
				default_icon: 'router-network'
			})
		});
		
		// result
		html += this.getFormRow({
			id: 'd_ead_result',
			content: `<div id="d_ead_form_result" class="form_result">...</div>`
		});
		
		// message
		html += this.getFormRow({
			id: 'd_ead_message',
			content: `<div id="d_ead_form_message" class="form_result">...</div>`
		});
		
		html += '</div>'; // dialog_box_content
		
		var buttons_html = "";
		buttons_html += `<div id="btn_ead_retry" class="button"><i class="mdi mdi-refresh">&nbsp;</i>${config.ui.buttons.retry}</div>`;
		buttons_html += `<div class="button primary" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i>${config.ui.buttons.close}</div>`;
		
		Dialog.showSimpleDialog(title, html, buttons_html);
		
		SingleSelect.init('#fe_ex_server');
		
		$('#fe_ex_server').on('change', function() {
			var id = $(this).val();
			if (!id) return; // sanity
			app.setPref('sta_server', id);
			
			$('#d_ead_form_result').removeClass().addClass('form_result').html('...');
			$('#d_ead_form_message').html('...');
			app.clearError();
			
			// now test alert
			app.api.post( 'app/test_alert', { ...alert, server: id }, function(resp) {
				if (resp.result) {
					var value = `<i class="mdi mdi-bell-ring-outline"></i><b>${config.ui.messages.alert_test_triggered}</b>`;
					$('#d_ead_form_result').addClass('triggered').html(value);
					
					// apply flash effect
					if (!$('#d_ead_form_result').hasClass('rflash')) {
						$('#d_ead_form_result').addClass('rflash');
						setTimeout( function() { $('#d_ead_form_result').removeClass('rflash'); }, 1500 );
					}
				}
				else {
					$('#d_ead_form_result').addClass('fail').html( `<i class="mdi mdi-bell-off-outline"></i>${config.ui.messages.alert_test_not_triggered}` );
					
					// apply flash effect
					if (!$('#d_ead_form_result').hasClass('iflash')) {
						$('#d_ead_form_result').addClass('iflash');
						setTimeout( function() { $('#d_ead_form_result').removeClass('iflash'); }, 1500 );
					}
				}
				$('#d_ead_form_message').html( encode_entities(resp.message) );
				
				
			} ); // api.get
		}); // on change
		
		$('#btn_ead_retry').on('click', function() {
			// retry the op
			$('#d_ead_form_result').html('...');
			$('#fe_ex_server').trigger('change');
		});
		
		// trigger change to load first server
		$('#fe_ex_server').trigger('change');
	}
	
	onDataUpdate(key, data) {
		// refresh list if alerts were updated
		if ((key == 'alerts') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onResize() {
		// resize codemirror to match
		this.handleEditorResize();
	}
	
	onThemeChange(theme) {
		// change codemirror theme too
		this.handleEditorThemeChange(theme);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		delete this.alert;
		delete this.actions;
		
		this.killEditor();
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
