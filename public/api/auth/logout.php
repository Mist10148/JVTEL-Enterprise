<?php

require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['POST']);

Auth::requireLogin();
Auth::checkCsrf();
Auth::logout();

Response::ok();
